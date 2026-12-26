# 토론토 벧엘 성결 교회 – 헌금 계수
**The Toronto Bethel Evangelical Church – Offering Count**

[한국어](#한국어) · [English](#english) · [Setup / 설치](#setup-for-the-person-in-charge)

## 한국어

헌금 계수 위원이 헌금을 세고 기록하는 웹 프로그램입니다. 설치할 필요 없이 인터넷 브라우저에서 사용합니다.

### 사용 방법

1. 담당자가 알려 준 주소를 브라우저에서 엽니다.
2. 비밀번호를 입력하고 **로그인**을 누릅니다. 12시간 동안 유지됩니다.
3. 지폐는 금액이 아니라 **장수**를 입력합니다. Enter나 Tab을 누르면 다음 칸으로 갑니다.
4. **제출**을 누르고 "저장되었습니다"가 나오는지 확인합니다.
5. 끝나면 **로그아웃**을 누릅니다. 여러 사람이 쓰는 컴퓨터에서는 꼭 하세요.

같은 날짜의 기록이 이미 있으면 저장하기 전에 한 번 더 묻습니다. "저장이 확인되지 않았습니다"가 나온 뒤 다시 제출할 때 이 질문이 나오면 첫 번째 제출이 이미 저장되었을 수 있으니, CSV를 내려받아 확인하세요.

### 기록이 저장되는 곳

기록은 온라인 데이터베이스(Supabase)에 저장됩니다. **CSV 내려받기**를 누르면 모든 기록이 Excel에서 열 수 있는 파일로 컴퓨터의 다운로드 폴더에 저장됩니다.

- **매주 CSV를 내려받아** 안전한 곳에 백업하세요. 무료 데이터베이스에는 자동 백업이 없습니다.
- 내려받은 파일을 고쳐도 온라인 기록은 바뀌지 않습니다.
- 잘못 제출한 기록은 이 프로그램에서 고치거나 지울 수 없습니다. 담당자에게 알려 주세요.
- 비밀번호를 아는 사람은 누구나 모든 기록을 볼 수 있습니다. 계수 위원과 재정 담당자에게만 알려 주세요.

## English

A web app that offering counters use to count and record the offering. It runs in a web browser, with nothing to install.

### How to use it

1. Open the address given to you by the person in charge.
2. Enter the password and press **Sign in**. You stay signed in for 12 hours.
3. For bills, enter the **number of bills**, not the dollar amount. Enter or Tab moves to the next box.
4. Press **Submit** and check that "Saved" appears.
5. When finished, press **Sign out**. Always do this on a shared computer.

If a date already has a record, the app asks before saving another. If you see that question when resubmitting after "Saving was not confirmed", the first submission may already be saved: download the CSV and check.

### Where the records are saved

Records are kept in an online database (Supabase). **Download CSV** saves every record to your computer's Downloads folder, as a file that opens in Excel.

- **Download the CSV every week** and keep it somewhere safe as a backup. The free database has no automatic backups.
- Editing a downloaded file does not change the online records.
- The app cannot change or delete a submitted record. Tell the person in charge about any mistake.
- Anyone with the password can see every record. Share it only with counters and the finance team.

## Setup (for the person in charge)

Do these once.

1. **Create the database.** In [Supabase](https://supabase.com/dashboard), create a project. **Canada (Central)** keeps the database in Canada; the region cannot be changed later. Use a long database password made of **letters and numbers only**, because symbols can break the address in step 3.
2. **Turn off the public API.** In the Supabase project, open [Data API](https://supabase.com/dashboard/project/_/integrations/data_api/overview) and switch **Enable Data API** off. This app does not use it. (The app also blocks it from reading its tables.)
3. **Connect the app.** In Supabase, press **Connect** at the top, choose **Transaction pooler**, and copy the address (it contains `:6543`). Replace `[YOUR-PASSWORD]`, including the brackets, with the database password. In the Vercel project, open **Settings → Environment Variables** and add it as `DATABASE_URL`, for **Production only**, so that test versions of the site cannot write to the real records.
4. **Set the app password.** In the same place, add `APP_PASSWORD` for **Production**. This is what counters type to sign in. Use at least 12 characters, and not the database password.
5. **Redeploy.** New settings only apply to new deployments.
6. **Check it.** Sign in and press **Download CSV**. You should get a file with only a heading row. The app creates its own tables.

To change the password, edit `APP_PASSWORD` and redeploy. Everyone is signed out. Do this whenever someone who knew it leaves the team.

To correct a record, use the SQL Editor in Supabase on the `offerings` table. Amounts there are in cents. Download the CSV first.

### If something goes wrong

- **"The server has a problem":** open **Logs** in Vercel. "Setup is incomplete" is followed by what to fix. If a database error is shown instead, check that the Supabase project is not paused, and that the password in `DATABASE_URL` is right.
- **The database is paused:** Supabase pauses free projects after about a week of low activity. The app contacts the database every day to help prevent this, but Supabase does not guarantee it. Supabase emails a warning first. To restart it, open the project and press **Resume project**. Records are kept, but a project paused for over a year cannot be restored.
- **"Too many attempts":** 10 wrong passwords from one internet connection block sign-in from there for 15 minutes.

### For developers

Requires Node.js LTS. `npm install`, then `npm test`; the tests use a temporary built-in Postgres. To run locally, copy `.env.example` to `.env`, fill it in, and run `npm start`. Use a separate database, not the real one.

Calculation and validation rules are in `public/offering.js`, shared by the browser and the server. Files in `public/` are visible to anyone, so never put private information there.
