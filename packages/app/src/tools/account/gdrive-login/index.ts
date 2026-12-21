import type { ToolDef } from '@sbox/ui/registry'

export const gdriveLoginTool: ToolDef = {
  key: 'gdrive-login',
  label: 'Google API 授权',
  description: '浏览器 OAuth 登录，导出 Google auth 格式的授权文件（clientId / clientSecret / refreshToken）',
  category: 'account',
  keywords: ['google', 'drive', 'gdrive', 'oauth', 'refresh token', '登录', '谷歌', '云盘', '授权'],
  component: () => import('./GdriveLoginView.vue'),
}
