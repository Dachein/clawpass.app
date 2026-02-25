#!/usr/bin/env node
/**
 * 注册/登录 ClawPass 并将 access_token 保存到本地
 * 用法: node scripts/auth-and-save-token.js <email> <password>
 * 或:   EMAIL=xxx PASSWORD=xxx node scripts/auth-and-save-token.js
 */
const API = process.env.CLAWPASS_API || 'https://api.clawpass.app';

async function main() {
  const email = process.env.EMAIL || process.argv[2];
  const password = process.env.PASSWORD || process.argv[3];

  if (!email || !password) {
    console.error('用法: node scripts/auth-and-save-token.js <email> <password>');
    console.error('或:   EMAIL=xxx PASSWORD=xxx node scripts/auth-and-save-token.js');
    process.exit(1);
  }

  // 先尝试登录
  let res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  let data = await res.json();

  if (!res.ok) {
    // 登录失败则尝试注册
    res = await fetch(`${API}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    data = await res.json();
  }

  if (!res.ok) {
    console.error('失败:', data.msg || data.error_description || data.error || JSON.stringify(data));
    process.exit(1);
  }

  const token = data.access_token;
  if (!token) {
    console.error('响应中无 access_token:', JSON.stringify(data, null, 2));
    process.exit(1);
  }

  const fs = require('fs');
  const path = require('path');
  const tokenPath = path.join(__dirname, '..', '.clawpass-token');
  fs.writeFileSync(tokenPath, token, 'utf8');
  console.log('access_token 已保存到:', tokenPath);
  console.log('Token 前缀:', token.slice(0, 20) + '...');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
