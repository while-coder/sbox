<script setup lang="ts">
import { ref, computed } from 'vue'
import { toast } from '@qingfeng346/ui-kit/composables/message.ts'
import { native } from '../../../platform/native'
import { GDRIVE_SCOPES, oauthLogin, type GdriveCreds } from './native'
import { saveTextFile } from '@sbox/ui/save'

type Phase = 'idle' | 'logging_in' | 'done'

const phase = ref<Phase>('idle')
const clientId = ref('')
const clientSecret = ref('')
const selectedScopes = ref<string[]>([])
const creds = ref<GdriveCreds | null>(null)
const copiedKey = ref('')
const savedHint = ref('')

const googleLinks = {
  cloudConsole: 'https://console.cloud.google.com/',
  authPlatform: 'https://console.cloud.google.com/auth/overview',
  playConsole: 'https://play.google.com/console/',
  authorizedApps: 'https://myaccount.google.com/connections',
}

const scopeGroups = [
  {
    label: 'Google Drive · 所有类型的文件',
    options: [
      { value: GDRIVE_SCOPES.driveMetadataReadonly, label: '仅查找文件和查看信息', hint: '查看名称、类型和文件 ID，可用于按名称定位表格。' },
      { value: GDRIVE_SCOPES.driveReadonly, label: '只读文件内容（含表格）', hint: '可下载 PDF，也可读取 Google 表格的单元格。' },
      { value: GDRIVE_SCOPES.drive, label: '新建、读写和管理文件（含表格）', hint: '可新建表格、上传文件，也可编辑和管理账号有权操作的文件。' },
    ],
  },
  {
    label: 'Google Sheets · 仅 Google 表格',
    options: [
      { value: GDRIVE_SCOPES.spreadsheetsReadonly, label: '只读已有表格', hint: '用表格链接或 ID 定位表格后，读取单元格数据。' },
      { value: GDRIVE_SCOPES.spreadsheets, label: '新建和读写表格', hint: '可新建 Google 表格文件，也可读取和修改已有表格的单元格、管理页签。' },
    ],
  },
  {
    label: 'Google Play',
    options: [
      { value: GDRIVE_SCOPES.androidpublisher, label: '发布、订单和应用管理', hint: '实际权限由 Play Console 中的账号权限决定' },
      { value: GDRIVE_SCOPES.playDeveloperReporting, label: '开发者报告', hint: '读取 Android vitals 等应用指标' },
    ],
  },
]

/** 授权文件内容：Google auth 库的 authorized_user 标准格式。 */
const authFileJson = computed(() => {
  if (!creds.value) return ''
  return JSON.stringify(
    {
      type: 'authorized_user',
      client_id: creds.value.clientId,
      client_secret: creds.value.clientSecret,
      refresh_token: creds.value.refreshToken,
    },
    null,
    2,
  )
})

async function start() {
  copiedKey.value = ''
  savedHint.value = ''
  phase.value = 'logging_in'
  try {
    creds.value = await oauthLogin(clientId.value, clientSecret.value, selectedScopes.value)
    phase.value = 'done'
  } catch (e: any) {
    phase.value = 'idle'
    toast.show('error', String(e?.message || e))
  }
}

async function openInBrowser(url: string) {
  try {
    await native.openExternalUrl(url)
  } catch (error) {
    toast.show('error', `无法打开系统浏览器：${String(error)}`)
  }
}

/** 把授权内容保存为可直接使用的授权文件。 */
async function saveAuthFile() {
  try {
    const ok = await saveTextFile(authFileJson.value, 'gdrive_token.json')
    if (ok) savedHint.value = '已保存，把该文件路径作为 --auth 参数传入即可'
  } catch (e: any) {
    toast.show('error', `保存失败: ${String(e?.message || e)}`)
  }
}

async function copyValue(key: string, value: string) {
  try {
    await navigator.clipboard.writeText(value)
    copiedKey.value = key
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = ''
    }, 2000)
  } catch (e: any) {
    toast.show('error', `复制失败: ${String(e?.message || e)}`)
  }
}

function reset() {
  phase.value = 'idle'
  creds.value = null
  copiedKey.value = ''
  savedHint.value = ''
}
</script>

<template>
  <div class="gdrive">
    <h2>Google API 授权</h2>
    <p class="lead">
      在浏览器中完成 Google OAuth 授权后，保存供命令行使用的授权文件。
    </p>

    <section v-if="phase === 'idle'" class="card">
      <div class="field-group">
        <h3 class="group-title">自定义客户端（可选）：拿到自己的 Client ID / Secret</h3>
        <ol class="guide">
          <li>
            打开
            <a class="link" :href="googleLinks.cloudConsole" @click.prevent="openInBrowser(googleLinks.cloudConsole)">Google Cloud Console</a>，
            在顶部项目选择器里新建或选中一个项目。
          </li>
          <li>
            进入「API 和服务 → 库」，按用途启用 Google Drive API、Google Sheets API、
            Google Play Android Developer API 或 Google Play Developer Reporting API。
          </li>
          <li>
            打开左侧
            <a class="link" :href="googleLinks.authPlatform" @click.prevent="openInBrowser(googleLinks.authPlatform)">Google Auth Platform</a>
            （即旧版「OAuth 权限请求页面」，首次使用会引导你配置）：在
            <strong>品牌塑造（Branding）</strong>里填好应用名称、支持邮箱等必填项，User Type 选
            <strong>外部（External）</strong>。
          </li>
          <li>
            切到
            <strong>目标对象（Audience）</strong>，把你自己的 Google 账号加到
            <strong>测试用户（Test users）</strong>
            （应用处于「测试」状态时只有测试用户能授权）。
          </li>
          <li>
            切到 <strong>客户端（Clients）→ 创建客户端</strong>，应用类型必须选
            <strong>桌面应用（Desktop app）</strong>
            ——该类型会自动放行本地回环重定向，无需登记端口。创建后弹窗里就有
            <code>Client ID</code> 与 <code>Client Secret</code>。
          </li>
        </ol>
        <p class="tip">
          💡 顺序别反：必须先做完第 3、4 步（同意页），第 5 步才建得了客户端。若在
          Google Drive API 页直接点「创建凭证」而同意页未配好，会被拦下来先要求配置同意页。
        </p>
      </div>

      <div class="field-group">
        <h3 class="group-title">填入凭据并登录</h3>
        <p class="tip" style="margin: 0 0 10px">
          💡 程序已内置公共客户端，两个输入框<strong>留空即可直接登录</strong>。若你想用自己的
          API 配额，按上方步骤创建后填入自己的 Client ID / Secret 覆盖。
        </p>
        <div class="input-row">
          <label class="input-label">Client ID</label>
          <input v-model="clientId" class="input" placeholder="留空使用内置客户端" />
        </div>
        <div class="input-row">
          <label class="input-label">Client Secret</label>
          <input v-model="clientSecret" class="input" type="password" placeholder="留空使用内置客户端" />
        </div>
        <p class="scope-note">Google 表格也属于 Drive 文件。只需新建或读写表格时，选 Sheets 权限即可。需要按名称找表格时，可加 Drive 的「仅查找文件和查看信息」。</p>
        <fieldset v-for="group in scopeGroups" :key="group.label" class="scope-group">
          <legend class="group-title">{{ group.label }}</legend>
          <label v-for="option in group.options" :key="option.value" class="scope-item">
            <input v-model="selectedScopes" type="checkbox" :value="option.value" />
            <span class="scope-text">
              <strong>{{ option.label }}</strong>
              <small>{{ option.hint }}</small>
            </span>
          </label>
          <p v-if="group.label === 'Google Play' && selectedScopes.includes(GDRIVE_SCOPES.androidpublisher)" class="hint">
            在 <a class="link" :href="googleLinks.playConsole" @click.prevent="openInBrowser(googleLinks.playConsole)">Play Console</a>
            的「用户和权限」中可限制指定应用和操作，例如仅允许测试轨道发布。
          </p>
        </fieldset>
      </div>
      <div class="actions">
        <button class="btn" :disabled="!selectedScopes.length" @click="start">浏览器登录</button>
        <button type="button" class="btn btn-outline" @click="openInBrowser(googleLinks.authorizedApps)">查看已授权应用</button>
      </div>
      <p class="hint">
        在 Google 账号的应用列表中可以查看权限或撤销授权。若提示「未返回 refresh token」，可以撤销旧授权后重试。
      </p>
    </section>

    <section v-else-if="phase === 'logging_in'" class="card">
      <div class="status">已在系统浏览器打开 Google 授权页，等待你完成授权…</div>
      <p class="hint">
        在浏览器里选择账号并同意授权后，这里会自动继续。最长等待 5 分钟。
      </p>
    </section>

    <section v-else-if="phase === 'done' && creds" class="card">
      <div class="status success">授权成功，refresh token 已就绪</div>

      <div class="field">
        <span class="field-label">实际授权范围</span>
        <code class="field-value">{{ creds.scope || 'Google 未返回授权范围' }}</code>
      </div>

      <div class="field-group">
        <h3 class="group-title">凭据</h3>
        <div class="field">
          <span class="field-label">clientId</span>
          <code class="field-value">{{ creds.clientId }}</code>
          <button class="copy-btn" @click="copyValue('clientId', creds.clientId)">
            {{ copiedKey === 'clientId' ? '已复制 ✓' : '复制' }}
          </button>
        </div>
        <div class="field">
          <span class="field-label">clientSecret</span>
          <code class="field-value">{{ creds.clientSecret }}</code>
          <button class="copy-btn" @click="copyValue('clientSecret', creds.clientSecret)">
            {{ copiedKey === 'clientSecret' ? '已复制 ✓' : '复制' }}
          </button>
        </div>
        <div class="field">
          <span class="field-label">refreshToken</span>
          <code class="field-value">{{ creds.refreshToken }}</code>
          <button class="copy-btn" @click="copyValue('refreshToken', creds.refreshToken)">
            {{ copiedKey === 'refreshToken' ? '已复制 ✓' : '复制' }}
          </button>
        </div>
      </div>

      <div class="field-group">
        <h3 class="group-title">授权文件（Google auth 格式）</h3>
        <p class="hint" style="margin: 0 0 8px">
          保存为 json 文件后，把文件路径作为 <code>--auth</code> 参数传入即可。
          文件内容含 refresh token，注意保管。
        </p>
        <button class="copy-btn snippet-copy" @click="saveAuthFile">保存授权文件…</button>
        <p v-if="savedHint" class="hint" style="color: var(--success); margin-top: 8px">{{ savedHint }}</p>
      </div>

      <div class="actions">
        <button class="btn btn-outline" @click="reset">返回</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.gdrive { max-width: 720px; margin: 0 auto; }
.lead { color: var(--fg-muted); margin-bottom: 20px; }
.card {
  background: var(--card); border: 1px solid var(--border); border-radius: var(--radius);
  padding: 20px; margin-bottom: 16px;
}
.status { font-size: 14px; margin-bottom: 12px; }
.status.success { color: var(--success); font-weight: 500; margin-bottom: 16px; }
.hint { font-size: 12px; color: var(--fg-muted); margin: 12px 0 0; line-height: 1.6; }

.guide {
  margin: 0 0 4px; padding-left: 22px;
  font-size: 13px; line-height: 1.7; color: var(--fg);
}
.guide li { margin-bottom: 6px; }
.guide li:last-child { margin-bottom: 0; }
.link { color: var(--primary); text-decoration: none; }
.link:hover { text-decoration: underline; }
.tip {
  margin: 10px 0 0; padding: 8px 12px;
  background: color-mix(in srgb, var(--primary) 8%, transparent);
  border-left: 3px solid var(--primary); border-radius: 4px;
  font-size: 12px; line-height: 1.6; color: var(--fg);
}

.field-group { margin-bottom: 20px; }
.field-group:last-of-type { margin-bottom: 12px; }
.group-title {
  font-size: 13px; font-weight: 600; color: var(--fg-muted);
  margin: 0 0 10px; text-transform: uppercase; letter-spacing: 0.5px;
}

.input-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; }
.input-label { flex: 0 0 100px; font-size: 12px; color: var(--fg-muted); }
.input {
  flex: 1 1 auto; min-width: 0; padding: 8px 10px;
  border: 1px solid var(--border); border-radius: 4px;
  background: var(--bg); color: inherit;
  font: 13px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace;
}

.scope-note { margin: 8px 0 12px; font-size: 12px; line-height: 1.5; color: var(--fg-muted); }
.scope-group { min-width: 0; margin: 0 0 14px; padding: 0; border: 0; display: flex; flex-direction: column; gap: 6px; }
.scope-group:last-child { margin-bottom: 0; }
.scope-item { display: flex; align-items: flex-start; gap: 8px; cursor: pointer; }
.scope-item input { margin-top: 2px; }
.scope-text { display: flex; flex-direction: column; gap: 2px; }
.scope-text strong { font-size: 13px; font-weight: 500; }
.scope-text small { font-size: 12px; color: var(--fg-muted); line-height: 1.5; }

.field {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; border-bottom: 1px solid var(--border);
}
.field:last-child { border-bottom: none; }
.field-label { flex: 0 0 100px; font-size: 12px; color: var(--fg-muted); }
.field-value {
  flex: 1 1 auto; min-width: 0;
  font: 12px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace;
  background: transparent; padding: 4px 6px; border-radius: 4px;
  word-break: break-all; user-select: text;
}
.copy-btn {
  flex: 0 0 auto; padding: 4px 10px; font-size: 12px;
  border: 1px solid var(--border); background: var(--card);
  border-radius: 4px; cursor: pointer;
}
.copy-btn:hover { background: var(--border); }

.snippet-copy { width: 100%; padding: 6px; }

.actions { display: flex; gap: 12px; margin-top: 8px; }
</style>
