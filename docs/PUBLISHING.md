# Merge into the existing RFID repository

Repository: [jayanthkc262-byte/rfid-asset-monitor](https://github.com/jayanthkc262-byte/rfid-asset-monitor)  
Reviewed baseline: [e9a22e0](https://github.com/jayanthkc262-byte/rfid-asset-monitor/commit/e9a22e0283e685e401f065cbeb504f7258ecbd32)  
Published demo: [RFID Asset Monitor](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/)

No GitHub changes were made during packaging. Back up today's main using **Code → Download ZIP** before merging. If main has changed since the reviewed baseline, compare those changes manually. Keep later work and merge conflicting edits carefully.

## Local Git on Windows

1. Extract the supplied archive. Locate the folder with README.md, web, firmware, .github and .vscode.
2. Use a clean checkout of the existing repository. In PowerShell, run the first block from a parent folder if you do not already have a clone.

```powershell
git clone https://github.com/jayanthkc262-byte/rfid-asset-monitor.git
Set-Location rfid-asset-monitor
git switch main
git pull --ff-only
git status --short
git switch -c rfid-software-prototype
```

3. Copy the **contents** of the extracted folder into this checkout, including dotfiles. Do not copy a ZIP or nest a second project folder. Preserve .git. No original files need deletion. If main still matches the reviewed version, merge the updated README.md and .gitignore. The original RFID_Monitor.ino, indicator.h and test.cpp are preserved.
4. Run the [verification steps](TESTING.md). Use an isolated output directory for compiled test programs. Inspect everything staged, especially configuration files, credentials and the workflow.

```powershell
git add .
git status --short
git diff --cached --stat
git diff --cached --check
git diff --cached -- README.md .gitignore .github/workflows/ci.yml
git commit -m "Add RFID inventory dashboard, private USB gateway and environmental analysis"
git push -u origin rfid-software-prototype
```

5. Open a pull request from the review branch into main. Inspect Files changed, confirm the original history is retained and review the software and firmware Actions jobs. Resolve failures before merging. Confirm the README links, screenshot and deployed demo after the merge. Never force-push.

## GitHub website alternative

From the repository's branch selector, create a review branch from current main. In File Explorer enable **View → Show → Hidden items**. Choose **Add file → Upload files**, drag the extracted contents including folders, and inspect the displayed relative paths. GitHub's web uploader may ignore hidden items. Use **Add file → Create new file** with the exact path, such as .github/workflows/ci.yml, and paste the corresponding text if a dotfile was omitted. Prefer the Git workflow if the browser flattens directories or fails to preserve files. Commit to the review branch and complete the same pull-request checks.

## Repository About

**Description**

ESP32 RFID inventory prototype with an interactive scan simulator, environmental anomaly analysis, USB telemetry, SQLite event history and optional Blynk monitoring.

**Website**

https://rfid-asset-monitor.mauveminnow256.chatgpt.site/

**Topics**

rfid, esp32, mfrc522, iot, asset-tracking, inventory-management, embedded-systems, arduino, platformio, python, flask, sqlite, javascript, anomaly-detection, blynk

**Profile README row**

```markdown
| [RFID Asset Monitor](https://github.com/jayanthkc262-byte/rfid-asset-monitor) | ESP32, C++, Python, Flask, SQLite, JavaScript | RFID inventory, environmental monitoring and anomaly analysis | [Interactive demo](https://rfid-asset-monitor.mauveminnow256.chatgpt.site/) |
```
