import { useState } from 'react'
import { PROVIDERS } from '../providers.js'

const trimUrl = (s) => String(s || '').trim().replace(/\/+$/, '')

export default function SettingsDialog({ settings, onSave, onClose }) {
  const [draft, setDraft] = useState(settings)
  const [test, setTest] = useState({ status: 'idle' })

  const update = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }))
    setTest({ status: 'idle' })
  }

  const matched = PROVIDERS.find(
    (p) => p.baseUrl && trimUrl(p.baseUrl) === trimUrl(draft.baseUrl)
  )

  const applyPreset = (p) => {
    if (p.id === 'relay') {
      // 买激活码的买家：地址是作者给的，已经填过就别覆盖
      setDraft((d) => ({
        ...d,
        baseUrl: d.baseUrl || p.baseUrl,
        model: d.model || p.models[0] || ''
      }))
      setTest({ status: 'idle' })
      return
    }
    if (p.id === 'local') {
      setDraft((d) => ({
        ...d,
        baseUrl: d.baseUrl || 'http://127.0.0.1:1234/v1',
        model: d.model || ''
      }))
      setTest({ status: 'idle' })
      return
    }
    setDraft((d) => ({ ...d, baseUrl: p.baseUrl, model: p.models[0] || d.model }))
    setTest({ status: 'idle' })
  }

  const runTest = async () => {
    if (!draft.baseUrl || !draft.model) {
      setTest({ status: 'error', message: '先把接口地址和模型名填上' })
      return
    }
    if (!window.api || !window.api.aiGenerate) {
      setTest({ status: 'error', message: '只能在桌面端测试' })
      return
    }
    setTest({ status: 'running' })
    try {
      const res = await window.api.aiGenerate({
        baseUrl: draft.baseUrl,
        apiKey: draft.apiKey,
        model: draft.model,
        messages: [{ role: 'user', content: '只回复两个字：可用' }]
      })
      if (res && res.ok) {
        // 走了作者中转时，服务端会回剩余额度，顺手显示出来
        const quota =
          typeof res.remaining === 'number'
            ? ` · 剩余 ${(res.remaining / 10000).toFixed(1)} 万 tokens`
            : ''
        setTest({ status: 'ok', message: `连通正常 · ${draft.model}${quota}` })
      } else {
        setTest({ status: 'error', message: (res && res.error) || '连接失败' })
      }
    } catch (e) {
      setTest({ status: 'error', message: String((e && e.message) || e) })
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <span className="dialog-title">AI 接口设置</span>
          <button className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="dialog-body">
          <p className="hint">
            选一家服务商，填上自己的 API Key 就能用。密钥只保存在这台电脑上，不会上传到任何地方。
          </p>

          <div className="prov-grid">
            {PROVIDERS.map((p) => {
              const on = matched
                ? matched.id === p.id
                : p.id === 'local' && Boolean(trimUrl(draft.baseUrl))
              return (
                <button
                  key={p.id}
                  className={on ? 'prov-card is-on' : 'prov-card'}
                  onClick={() => applyPreset(p)}
                >
                  <span className="prov-name">
                    {p.name}
                    {on ? <span className="prov-dot" /> : null}
                  </span>
                  <span className="prov-note">{p.note}</span>
                </button>
              )
            })}
          </div>

          <label className="field">
            <span className="field-label">接口地址（OpenAI 兼容，填到 /v1 这一级）</span>
            <input
              placeholder="https://api.deepseek.com/v1"
              value={draft.baseUrl}
              onChange={(e) => update('baseUrl', e.target.value)}
            />
          </label>

          <label className="field">
            <span className="field-label">
              {matched && matched.id === 'relay' ? '激活码' : 'API Key'}
              {matched && matched.keySite ? `（在 ${matched.keySite} 申请）` : ''}
              {matched && matched.keyLabel ? `（填${matched.keyLabel}，不用再申请 Key）` : ''}
            </span>
            <input
              type="password"
              placeholder={
                matched && matched.id === 'relay'
                  ? 'ABCD-EFGH-JKLM-NPQR'
                  : 'sk-...（本地网关可留空）'
              }
              value={draft.apiKey}
              onChange={(e) => update('apiKey', e.target.value)}
            />
          </label>

          <label className="field">
            <span className="field-label">模型名</span>
            <input
              placeholder="deepseek-chat"
              value={draft.model}
              onChange={(e) => update('model', e.target.value)}
            />
          </label>

          {matched && matched.models.length ? (
            <div className="prov-models">
              {matched.models.map((m) => (
                <button
                  key={m}
                  className={draft.model === m ? 'prov-chip is-on' : 'prov-chip'}
                  onClick={() => update('model', m)}
                >
                  {m}
                </button>
              ))}
            </div>
          ) : null}

          <div className="test-line">
            <button className="btn" disabled={test.status === 'running'} onClick={runTest}>
              {test.status === 'running' ? '测试中…' : '测试连接'}
            </button>
            {test.status === 'ok' ? <span className="test-ok">{test.message}</span> : null}
            {test.status === 'error' ? <span className="test-err">{test.message}</span> : null}
          </div>

          <p className="hint">
            写正文、AI 对话、点评都会走这个接口。买了激活码的话选「作者中转」：地址填作者给的
            中转地址（到 /v1 这一级），激活码填在 Key 那一栏，不用另外申请。额度用完或激活码
            无效时，对话里会直接给出中文提示。国内直连推荐 DeepSeek 或通义。
          </p>
        </div>

        <div className="dialog-foot">
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn primary" onClick={() => onSave(draft)}>
            保存
          </button>
        </div>
      </div>
    </div>
  )
}
