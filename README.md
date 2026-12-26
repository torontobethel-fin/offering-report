# 토론토 벧엘 성결 교회 – 헌금 계수
**The Toronto Bethel Evangelical Church – Offering Count**

[한국어](#한국어) · [English](#english)

## 한국어

헌금 계수 위원이 헌금을 세고 기록하는 프로그램입니다. 이 컴퓨터에서만 열리며, 인터넷으로 기록을 보내지 않습니다.

### 처음 한 번만 하는 준비

1. <https://nodejs.org> 에서 Node.js **LTS** 버전을 내려받아 설치합니다.
2. 이 프로그램 폴더(`offering-report`)를 컴퓨터에 저장합니다.
3. 터미널(Windows는 "명령 프롬프트")을 엽니다.
4. `cd`와 한 칸을 입력하고, 프로그램 폴더를 터미널 창으로 끌어다 놓은 뒤 Enter를 누릅니다.
5. 아래 명령을 입력하고 Enter를 누릅니다. 이때만 인터넷이 필요합니다.

   ```
   npm install
   ```

### 사용할 때마다

1. 터미널을 열고 위의 4번처럼 프로그램 폴더로 이동합니다.
2. 아래 명령을 입력하고 Enter를 누릅니다.

   ```
   npm start
   ```

3. 인터넷 브라우저에서 <http://localhost:3000> 을 엽니다.
4. 지폐는 금액이 아니라 **장수**를 입력합니다. Enter나 Tab을 누르면 다음 칸으로 갑니다.
5. **제출**을 누르고 "저장되었습니다"가 나오는지 확인합니다.
6. 끝나면 터미널에서 `Ctrl + C`를 누릅니다.

### 기록이 저장되는 곳

프로그램 폴더 안의 **`data/offerings.csv`** 파일입니다. 첫 제출 때 자동으로 만들어지며, 제출할 때마다 한 줄씩 추가됩니다.

- **백업하세요.** 기록은 이 파일에만 있습니다. 매주 USB 등 안전한 곳에 복사해 두세요.
- **Excel로 볼 때는 복사본을 여세요.** 원본이 열려 있으면 저장이 안 될 수 있고, Excel에서 원본을 저장하면 날짜 형식이 바뀌어 같은 날짜 경고가 나오지 않을 수 있습니다.
- 같은 날짜의 기록이 이미 있으면 저장하기 전에 한 번 더 묻습니다.
- 잘못 제출한 기록은 프로그램에서 고치거나 지울 수 없습니다. 재정 담당자에게 알려 주세요.

### 문제가 생기면

- **"포트가 이미 사용 중입니다":** 프로그램이 이미 켜져 있을 수 있습니다. 브라우저에서 <http://localhost:3000> 을 열어 보세요.
- **"저장하지 못했습니다":** Excel에서 `offerings.csv`를 닫고 다시 제출하세요.

## English

This program helps offering counters count and record the offering. It opens only on this computer and does not send records over the internet.

### One-time setup

1. Download and install the **LTS** version of Node.js from <https://nodejs.org>.
2. Save this program's folder (`offering-report`) on the computer.
3. Open Terminal (on Windows, "Command Prompt").
4. Type `cd` and a space, drag the program folder onto the window, and press Enter.
5. Type this command and press Enter. This is the only step that needs the internet.

   ```
   npm install
   ```

### Each time you use it

1. Open Terminal and go to the program folder, as in step 4 above.
2. Type this command and press Enter.

   ```
   npm start
   ```

3. Open <http://localhost:3000> in a web browser.
4. For bills, enter the **number of bills**, not the dollar amount. Enter or Tab moves to the next box.
5. Press **Submit** and check that "Saved" appears.
6. When finished, press `Ctrl + C` in Terminal.

### Where the records are saved

In **`data/offerings.csv`**, inside the program folder. The file is created on the first submission, and each submission adds one line.

- **Back it up.** This file is the only copy. Copy it to a USB drive or another safe place every week.
- **To view it in Excel, open a copy.** Saving may fail while the original is open, and saving the original from Excel can change the date format, which may stop the same-date warning from appearing.
- If a date already has a record, the program asks before saving another.
- The program cannot change or delete a submitted record. Tell the treasurer about any mistake.

### If something goes wrong

- **"Port is already in use":** the program may already be running. Try opening <http://localhost:3000>.
- **"Not saved":** close `offerings.csv` in Excel and submit again.

### For developers

`npm test` runs the automated tests. The calculation and validation rules are in `public/offering.js`, shared by the browser and the server. To use another port or file, set the `PORT` or `DATA_FILE` environment variable.
