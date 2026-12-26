'use strict';

const path = require('node:path');
const { createApp } = require('./src/app.js');
const { createStore } = require('./src/csv-store.js');

const HOST = '127.0.0.1'; // this computer only
const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'offerings.csv');

const server = createApp(createStore(DATA_FILE)).listen(PORT, HOST);

server.on('listening', () => {
  console.log('헌금 계수 앱이 시작되었습니다. / Offering Count is running.');
  console.log(`  브라우저 주소 / Open in browser: http://localhost:${PORT}`);
  console.log(`  저장 파일 / Records saved to:    ${DATA_FILE}`);
  console.log('  종료 / To stop: Ctrl + C');
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`포트 ${PORT}이(가) 이미 사용 중입니다. 앱이 이미 켜져 있는지 확인하세요.`);
    console.error(`Port ${PORT} is already in use. The app may already be running: http://localhost:${PORT}`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
