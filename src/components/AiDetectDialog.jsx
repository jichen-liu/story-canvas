import { useMemo } from 'react'
import { detectAITaste } from '../aiDetect.js'

export default function AiDetectDialog({ text, title, onClose }) {
  const result = useMemo(() => detectAITaste(text), [text])

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <span className="dialog-title">AI 味检测 · {title}</span>
          <button className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="dialog-body">
          {!result.ready ? (
            <p className="hint">正文太短（不足 200 字），样本不够，检测不准。先写一段再看。</p>
          ) : (
            <>
              <div className="score-row">
                <span className={result.score >= 60 ? 'score-num is-high' : result.score >= 35 ? 'score-num' : 'score-num is-low'}>
                  {result.score}
                </span>
                <span className="score-meta">
                  <span className="score-level">{result.level}</span>
                  <span className="score-sub">{result.chars} 字 · {result.findings.length} 项命中</span>
                </span>
              </div>

              {result.findings.length === 0 ? (
                <p className="hint">没有命中明显特征。可以放心往下写。</p>
              ) : (
                result.findings.map((f) => (
                  <div className="finding" key={f.id}>
                    <div className="finding-head">
                      <span className="finding-label">{f.label}</span>
                      <span className="finding-count">{f.count} 处</span>
                    </div>
                    <div className="finding-sample">{f.sample}</div>
                    <div className="finding-tip">{f.tip}</div>
                  </div>
                ))
              )}
            </>
          )}
        </div>

        <div className="dialog-foot">
          <span className="hint">本地规则检测，不联网、不花钱，只看文本特征。</span>
          <div className="spacer" />
          <button className="btn primary" onClick={onClose}>
            知道了
          </button>
        </div>
      </div>
    </div>
  )
}
