import { snapshot } from "../web/snapshot.js";
const events = {
  gate: "A badge check denied a transfer",
  strain: "A flex sensor limit was exceeded",
  late: "An asset is overdue",
  service: "An inspection is due",
  temp: "Temperature exceeded its limit",
  rh: "Humidity exceeded its limit",
  invalid: "An invalid sensor sample arrived",
  missing: "An expected scan was missed",
  offline: "A reader is offline",
  deviation: "Unusual temperature",
  route: "An unusual transfer was observed",
};
export async function api(request, env, send = fetch) {
  const url = new URL(request.url),
    route = url.pathname.slice(5),
    h = request.headers;
  const id = h.get("oai-authenticated-user-id"),
    email = h.get("oai-authenticated-user-email");
  const json = (data, status = 200) =>
    Response.json(data, {
      status,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  const bad = (error, code = 400) => json({ error }, code);
  if (!id || !email)
    return route === "account"
      ? json({ member: false })
      : bad("Sign in required", 401);
  if (h.get("X-RFID-Client") !== "station") return bad("Client required", 403);
  const sql = (q, ...p) => env.DB.prepare(q).bind(...p);
  const ready = !!(env.RESEND_API_KEY && env.RFID_FROM);
  const facility = url.searchParams.get("facility") || "BLR";
  if (!["BLR", "MAA", "PNQ", "BOM", "HYD", "COK", "BDQ", "CJB", "STV", "NDA"].includes(facility))
    return bad("Invalid facility");
  // The trusted gateway supplies identity. Browser data never sets a role.
  let role = null;
  try {
    const roles = JSON.parse(env.RFID_TEAM_ROLES || "{}"),
      key = email.toLowerCase();
    if (
      Object.hasOwn(roles, key) &&
      ["admin", "manager", "operator", "security"].includes(roles[key])
    )
      role = roles[key];
  } catch {}
  const teamKey = JSON.stringify(["team", "totals", facility]);
  if (route === "team" && !role) return bad("Team access required", 403);
  const scope = facility === "BLR" ? id : JSON.stringify([id, facility]);
  try {
    if (request.method === "GET") {
      if (route === "team") {
        const shared = await sql(
          "SELECT * FROM workspace WHERE user_id=?",
          teamKey,
        ).first();
        const totals = shared?.backup ? JSON.parse(shared.backup) : null;
        if (role === "security" && totals) {
          delete totals.loan;
          delete totals.service;
        }
        return json({
          role,
          totals,
          rev: shared?.revision || 0,
          updated: shared?.updated || null,
        });
      }
      const row = await sql(
        "SELECT * FROM workspace WHERE user_id=?",
        scope,
      ).first();
      if (route === "account")
        return json({
          member: true,
          role,
          rev: row?.revision || 0,
          updated: row?.updated || null,
          enabled:
            scope === id
              ? !!row?.enabled
              : !!(
                  await sql(
                    "SELECT enabled FROM workspace WHERE user_id=?",
                    id,
                  ).first()
                )?.enabled,
          ready,
        });
      if (route === "restore" && row?.backup)
        return json({ data: JSON.parse(row.backup) });
      return bad("No record", 404);
    }
    if (
      request.method !== "POST" ||
      h.get("Origin") !== url.origin ||
      h.get("Content-Type") !== "application/json"
    )
      return bad("Invalid request", 403);
    const len = +h.get("Content-Length");
    if (!len || len > 350000) return bad("Invalid payload size", 413);
    let body;
    try {
      body = await request.json();
    } catch {
      return bad("Invalid JSON");
    }
    if (!body || typeof body !== "object") return bad("Invalid payload");
    const t = Date.now();
    if (route === "team") {
      if (!Number.isSafeInteger(body.rev) || body.rev < 0)
        return bad("Invalid revision");
      if (role === "security") return bad("Read only", 403);
      const previous = await sql(
        "SELECT * FROM workspace WHERE user_id=?",
        teamKey,
      ).first();
      if ((previous?.revision || 0) !== body.rev)
        return bad("Reopen the team panel first.", 409);
      let totals;
      if (body.action === "approve") {
        if (!["manager", "admin"].includes(role))
          return bad("Manager required", 403);
        if (!previous?.backup) return bad("Nothing to review", 409);
        totals = { ...JSON.parse(previous.backup), approved: true };
      } else if (body.action === "clear") {
        if (role !== "admin") return bad("Administrator required", 403);
        totals = null;
      } else if (body.action === "submit") {
        const { assets, loan, service, holds } = body;
        if (
          ![assets, loan, service, holds].every(
            (x) => Number.isInteger(x) && x >= 0 && x <= 500 && x <= assets,
          )
        )
          return bad("Check totals");
        totals = { assets, loan, service, holds, approved: false };
      } else return bad("Invalid action");
      const v = await sql(
        "INSERT INTO workspace(user_id,revision,backup,updated) VALUES (?,1,?,?) ON CONFLICT(user_id) DO UPDATE SET revision=revision+1,backup=excluded.backup,updated=excluded.updated WHERE revision=? RETURNING revision",
        teamKey,
        totals ? JSON.stringify(totals) : null,
        t,
        body.rev,
      ).first();
      return v
        ? json({ rev: v.revision })
        : bad("Reopen the team panel first.", 409);
    }
    if (route === "save") {
      if (!Number.isSafeInteger(body.rev) || body.rev < 0)
        return bad("Invalid revision");
      let data;
      try {
        data = JSON.stringify(snapshot(body.data));
      } catch {
        return bad("Invalid inventory");
      }
      const v = await sql(
        "INSERT INTO workspace(user_id,revision,backup,updated) VALUES (?,1,?,?) ON CONFLICT(user_id) DO UPDATE SET revision=revision+1,backup=excluded.backup,updated=excluded.updated WHERE revision=? RETURNING revision",
        scope,
        data,
        t,
        body.rev,
      ).first();
      return v
        ? json({ rev: v.revision })
        : bad("A newer backup exists. Reopen Cloud to review it.", 409);
    }
    if (!ready) return bad("Sender not configured", 503);
    if (route === "preference" && typeof body.enabled === "boolean") {
      await sql(
        "INSERT INTO workspace(user_id,enabled) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled",
        id,
        Number(body.enabled),
      ).run();
      return json({ enabled: body.enabled });
    }
    if (
      route === "notify" &&
      typeof body.kind === "string" &&
      Object.hasOwn(events, body.kind)
    ) {
      const slot = await sql(
        "UPDATE workspace SET last_mail=? WHERE user_id=? AND enabled=1 AND last_mail<=? RETURNING last_mail",
        t,
        id,
        t - 300000,
      ).first();
      if (!slot) return bad("Email disabled or cooldown active", 429);
      const result = await send("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.RFID_FROM,
          to: [email],
          subject: "RFID Asset Monitor · Demo alert",
          text:
            events[body.kind] +
            ". This notification comes from your simulation. Open the Alert center on the originating browser to review the event.",
        }),
      });
      if (!result.ok) return bad("Email provider rejected request", 502);
      return json({ accepted: true });
    }
    return bad("Unsupported operation", 404);
  } catch {
    return bad("Cloud request failed", 503);
  }
}
