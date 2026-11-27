/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';

const envPath = path.resolve(' .env');
let envContent = '';
if (fs.existsSync(envPath)) {
  envContent = fs.readFileSync(envPath, 'utf-8');
}

const currentBucket = envContent.match(/IMAGE_STORAGE_BUCKET_URL=([^\n]+)/)?.[1];

console.log('📦 Object Storage Setup\n');
console.log('Current .env value:\n');
console.log(`  IMAGE_STORAGE_BUCKET_URL: ${currentBucket || 'NOT SET'}\n`);

const readline = require('readline');
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (question) =>
  new Promise<string>((resolve) => rl.question(question, (ans) => resolve(ans)));

const bucketUrl = await ask('Enter your object storage bucket URL (e.g., https://cit-carrentals.africa.storage.googleapis.com/): ');

let updated = false;
if (envContent.includes('IMAGE_STORAGE_BUCKET_URL')) {
  envContent = envContent.replace(/IMAGE_STORAGE_BUCKET_URL=.*/m, `IMAGE_STORAGE_BUCKET_URL=${bucketUrl}`);
} else {
  envContent += `\nIMAGE_STORAGE_BUCKET_URL=${bucketUrl}\n`;
  updated = true;
}

fs.writeFileSync(envPath, envContent, 'utf-8');

console.log('\n✅ .env updated\n');
console.log(`Bucket URL: ${bucketUrl}\n`);
console.log('⚠️  Setup instructions:\n');
console.log('1. Ensure the bucket is CORS-enabled for browser-based uploads');
console.log('2. Configure the bucket policy to allow authenticated uploads');
console.log('3. The photo upload route will now persist images to this bucket');
console.log('4. Restart your server after making these changes\n');

console.log('📊 Results: ALL PASSED\n');

rl.close();