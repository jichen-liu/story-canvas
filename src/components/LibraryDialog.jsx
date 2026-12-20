import { useState } from 'react'
import { useLibrary, setLibrary, resetLibrary } from '../libraryStore.js'
import LibCards from './LibCards.jsx'

export default function LibraryDialog({ onClose, onAddScene, onAddGoldfinger, onAddVillain }) {
  const lib = useLibrary()
  const [tab, setTab] = useState('genre')
  const [genreId, setGenreId] = useState('')
  const [nameGroupId, setNameGroupId] = useState('')
  const [nameEdit, setNameEdit] = useState(false)
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState(null)
  const [copied, setCopied] = useState('')
  const [newTag, setNewTag] = useState('')

  const patch = (key, list) => setLibrary({ ...lib, [key]: list })

  const genres = lib.genres || []
  const genreIndex = Math.max(0, genres.findIndex((g) => g.id === genreId))
  const genre = genres[genreIndex] || null

  const nameGroups = lib.names || []
  const nameGroupIndex = Math.max(0, nameGroups.findIndex((g) => g.id === nameGroupId))
  const nameGroup = nameGroups[nameGroupIndex] || null

  const flash = (msg) => {
    setCopied(msg)
    setTimeout(() => setCopied(''), 1500)
  }

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      flash('已复制')
    } catch {
      flash('复制失败')
    }
  }

  const emotionText = (e) =>
    [`【${e.name}】`, ...(e.layers || []).map(([k, v]) => `${k}：${v}`), `忌：${e.avoid}`].join('\n')

  const addEmotion = () => {
    const list = [{ name: '新情绪', layers: [['生理', ''], ['动作', ''], ['语言', ''], ['环境', ''], ['旁人', '']], avoid: '' }, ...lib.emotions]
    patch('emotions', list)
    setEditing('emotion-0')
  }

  const addFight = () => {
    patch('fights', [{ beat: '新节拍', write: '', avoid: '' }, ...lib.fights])
    setEditing('fight-0')
  }

  const addMomentum = () => {
    patch('momentum', [{ title: '新手手法', example: '' }, ...lib.momentum])
    setEditing('momentum-0')
  }

  const patchGenre = (gi, next) => {
    const list = [...genres]
    list[gi] = next
    patch('genres', list)
  }

  const updateScene = (gi, si, next) => {
    const g = genres[gi]
    const scenes = [...(g.scenes || [])]
    scenes[si] = next
    patchGenre(gi, { ...g, scenes })
  }

  const addScene = () => {
    if (!genre) return
    patchGenre(genreIndex, {
      ...genre,
      scenes: [{ name: '新场景', beat: '', hook: '', avoid: '' }, ...(genre.scenes || [])]
    })
    setEditing(`scene-${genreIndex}-0`)
  }

  const removeScene = (gi, si) => {
    const g = genres[gi]
    patchGenre(gi, { ...g, scenes: (g.scenes || []).filter((_, i) => i !== si) })
    setEditing(null)
  }

  const addGenre = () => {
    const id = `genre-${Date.now().toString(36)}`
    patch('genres', [...genres, { id, name: '新分类', group: '自建', desc: '', tags: [], scenes: [] }])
    setGenreId(id)
    setEditing(`meta-${genres.length}`)
  }

  const removeGenre = () => {
    if (!genre) return
    if (!window.confirm(`删除分类「${genre.name}」会把里面的场景一起删掉，确定？`)) return
    patch('genres', genres.filter((_, i) => i !== genreIndex))
    setGenreId('')
    setEditing(null)
  }

  const sceneText = (g, s) =>
    [
      `【${g.name}·${s.name}】`,
      `写：${s.beat || ''}`,
      s.hook ? `钩：${s.hook}` : '',
      s.avoid ? `忌：${s.avoid}` : ''
    ]
      .filter(Boolean)
      .join('\n')

  const patchNameGroup = (gi, next) => {
    const list = [...nameGroups]
    list[gi] = next
    patch('names', list)
  }

  const addNameGroup = () => {
    const name = window.prompt('新分组名字，比如「魔道称呼」')
    if (!name || !name.trim()) return
    const id = `names-${Date.now().toString(36)}`
    patch('names', [...nameGroups, { id, name: name.trim(), items: [] }])
    setNameGroupId(id)
    setNameEdit(false)
  }

  const addName = () => {
    const v = newName.trim()
    if (!v || !nameGroup) return
    patchNameGroup(nameGroupIndex, { ...nameGroup, items: [...(nameGroup.items || []), v] })
    setNewName('')
  }

  const removeName = (i) => {
    if (!nameGroup) return
    patchNameGroup(nameGroupIndex, { ...nameGroup, items: (nameGroup.items || []).filter((_, k) => k !== i) })
  }

  const pickNames = () => {
    const pool = (nameGroup ? nameGroup.items || [] : []).slice()
    if (!pool.length) return
    const picked = []
    while (picked.length < 5 && pool.length) {
      picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
    }
    copy(picked.join('、'))
  }

  const updateAt = (key, index, next) => {
    const list = [...lib[key]]
    list[index] = next
    patch(key, list)
  }

  const removeAt = (key, index) => {
    patch(key, lib[key].filter((_, i) => i !== index))
    setEditing(null)
  }

  return (
    <div className="dlg-mask" onClick={onClose}>
      <div className="dlg lib-dlg" onClick={(e) => e.stopPropagation()}>
        <div className="dlg-head">
          <strong>素材库</strong>
          {copied ? <span className="lib-hint">{copied}</span> : null}
          <button className="ws-mini" onClick={() => copy(JSON.stringify(lib, null, 2))}>
            导出
          </button>
          <button
            className="ws-mini"
            onClick={() => {
              if (window.confirm('恢复默认会丢掉你自己加的全部素材，确定？')) resetLibrary()
            }}
          >
            恢复默认
          </button>
          <button className="ws-mini" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="lib-tabs">
          <span className={'lib-tab' + (tab === 'genre' ? ' on' : '')} onClick={() => { setTab('genre'); setEditing(null) }}>
            题材
          </span>
          <span className={'lib-tab' + (tab === 'gf' ? ' on' : '')} onClick={() => { setTab('gf'); setEditing(null) }}>
            金手指
          </span>
          <span className={'lib-tab' + (tab === 'villain' ? ' on' : '')} onClick={() => { setTab('villain'); setEditing(null) }}>
            反派
          </span>
          <span className={'lib-tab' + (tab === 'name' ? ' on' : '')} onClick={() => { setTab('name'); setEditing(null) }}>
            名字
          </span>
          <span className={'lib-tab' + (tab === 'emotion' ? ' on' : '')} onClick={() => { setTab('emotion'); setEditing(null) }}>
            情绪
          </span>
          <span className={'lib-tab' + (tab === 'fight' ? ' on' : '')} onClick={() => { setTab('fight'); setEditing(null) }}>
            打斗节拍
          </span>
          <span className={'lib-tab' + (tab === 'momentum' ? ' on' : '')} onClick={() => { setTab('momentum'); setEditing(null) }}>
            气势手法
          </span>
          <span className={'lib-tab' + (tab === 'tags' ? ' on' : '')} onClick={() => { setTab('tags'); setEditing(null) }}>
            性格标签
          </span>
          <span className="lib-hint">
            {tab === 'tags'
              ? '点 × 删除，回车新增'
              : tab === 'genre'
                ? '先选分类，点卡片复制'
                : tab === 'name'
                  ? nameEdit
                    ? '编辑模式：点名字删除'
                    : '点名字复制'
                  : '点卡片复制，点编辑修改'}
          </span>
        </div>

        <div className="lib-body">
          {tab === 'genre' ? (
            <>
              <div className="tag-wrap">
                {genres.map((g, i) => (
                  <span
                    key={g.id || i}
                    className={'tag' + (genre && g.id === genre.id ? ' on' : '')}
                    onClick={() => {
                      setGenreId(g.id)
                      setEditing(null)
                    }}
                  >
                    {g.name}
                  </span>
                ))}
                <span className="tag tag-add" onClick={addGenre}>
                  + 分类
                </span>
              </div>

              {genre ? (
                editing === `meta-${genreIndex}` ? (
                  <div className="lib-card editing">
                    <div className="lib-edit-row">
                      <input
                        className="lib-input"
                        value={genre.name}
                        onChange={(e) => patchGenre(genreIndex, { ...genre, name: e.target.value })}
                        placeholder="分类名"
                      />
                      <input
                        className="lib-input"
                        value={genre.group || ''}
                        onChange={(e) => patchGenre(genreIndex, { ...genre, group: e.target.value })}
                        placeholder="男频 / 女频 / 自建"
                      />
                    </div>
                    <input
                      className="lib-input"
                      value={genre.desc || ''}
                      onChange={(e) => patchGenre(genreIndex, { ...genre, desc: e.target.value })}
                      placeholder="这个分类靠什么吸引读者"
                    />
                    <input
                      className="lib-input"
                      value={(genre.tags || []).join('、')}
                      onChange={(e) =>
                        patchGenre(genreIndex, {
                          ...genre,
                          tags: e.target.value.split(/[、,，]/).map((t) => t.trim()).filter(Boolean)
                        })
                      }
                      placeholder="标签，用、隔开"
                    />
                    <div className="lib-edit-foot">
                      <button className="ws-mini" onClick={removeGenre}>
                        删除分类
                      </button>
                      <div className="spacer" />
                      <button className="ws-mini" onClick={() => setEditing(null)}>
                        完成
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="lib-genre-head">
                    <div className="lib-genre-title">
                      <strong>{genre.name}</strong>
                      {genre.group ? <span className="lib-genre-group">{genre.group}</span> : null}
                      <span className="lib-copy" onClick={() => setEditing(`meta-${genreIndex}`)}>
                        编辑
                      </span>
                    </div>
                    {genre.desc ? <div className="lib-genre-desc">{genre.desc}</div> : null}
                    {(genre.tags || []).length ? (
                      <div className="lib-genre-tags">{(genre.tags || []).join('　')}</div>
                    ) : null}
                  </div>
                )
              ) : null}

              <button className="ws-mini lib-add" onClick={addScene} disabled={!genre}>
                + 新增场景
              </button>

              {(genre ? genre.scenes || [] : []).map((s, si) => {
                const id = `scene-${genreIndex}-${si}`
                if (editing === id) {
                  return (
                    <div key={id} className="lib-card editing">
                      <input
                        className="lib-input"
                        value={s.name}
                        onChange={(e) => updateScene(genreIndex, si, { ...s, name: e.target.value })}
                        placeholder="场景名"
                      />
                      <input
                        className="lib-input"
                        value={s.beat}
                        onChange={(e) => updateScene(genreIndex, si, { ...s, beat: e.target.value })}
                        placeholder="怎么写：顺序、要点"
                      />
                      <input
                        className="lib-input"
                        value={s.hook || ''}
                        onChange={(e) => updateScene(genreIndex, si, { ...s, hook: e.target.value })}
                        placeholder="可用的钩子 / 爽点"
                      />
                      <input
                        className="lib-input"
                        value={s.avoid || ''}
                        onChange={(e) => updateScene(genreIndex, si, { ...s, avoid: e.target.value })}
                        placeholder="忌：常见写崩的地方"
                      />
                      <div className="lib-edit-foot">
                        <button className="ws-mini" onClick={() => removeScene(genreIndex, si)}>
                          删除
                        </button>
                        <div className="spacer" />
                        <button className="ws-mini" onClick={() => setEditing(null)}>
                          完成
                        </button>
                      </div>
                    </div>
                  )
                }
                return (
                  <div key={id} className="lib-card" onClick={() => copy(sceneText(genre, s))}>
                    <div className="lib-card-head">
                      <strong>{s.name}</strong>
                      {onAddScene ? (
                        <span
                          className="lib-copy"
                          onClick={(ev) => {
                            ev.stopPropagation()
                            onAddScene(genre, s)
                          }}
                        >
                          加到画布
                        </span>
                      ) : null}
                      <span
                        className="lib-copy"
                        onClick={(ev) => {
                          ev.stopPropagation()
                          setEditing(id)
                        }}
                      >
                        编辑
                      </span>
                    </div>
                    <div className="lib-rows">
                      <div className="lib-row">
                        <span className="lib-k">写</span>
                        <span className="lib-v">{s.beat}</span>
                      </div>
                      {s.hook ? (
                        <div className="lib-row">
                          <span className="lib-k">钩</span>
                          <span className="lib-v">{s.hook}</span>
                        </div>
                      ) : null}
                    </div>
                    {s.avoid ? <div className="lib-avoid">{s.avoid}</div> : null}
                  </div>
                )
              })}
            </>
          ) : null}

          {tab === 'gf' ? (
            <LibCards
              items={lib.goldenfingers || []}
              fields={[
                { key: 'name', label: '金手指', placeholder: '金手指名' },
                { key: 'type', label: '流派', placeholder: '系统流 / 机缘流 / 重生流' },
                { key: 'rule', label: '规则', placeholder: '它怎么运作' },
                { key: 'grow', label: '成长', placeholder: '怎么变强' },
                { key: 'cost', label: '代价', placeholder: '用一次付什么' },
                { key: 'fit', label: '适合', placeholder: '适合什么题材' },
                { key: 'avoid', label: '忌', placeholder: '最容易写崩的地方' }
              ]}
              onChange={(list) => patch('goldenfingers', list)}
              addLabel="新增金手指"
              emptyItem={{ name: '新金手指', type: '', rule: '', grow: '', cost: '', fit: '', avoid: '' }}
              onCopy={copy}
              action={onAddGoldfinger ? { label: '加到画布', onClick: onAddGoldfinger } : undefined}
            />
          ) : null}

          {tab === 'villain' ? (
            <LibCards
              items={lib.villains || []}
              fields={[
                { key: 'name', label: '原型', placeholder: '反派原型' },
                { key: 'role', label: '位置', placeholder: '在故事里占什么位置' },
                { key: 'motive', label: '动机', placeholder: '他为什么要这么做' },
                { key: 'voice', label: '说话', placeholder: '说话方式' },
                { key: 'exit', label: '退场', placeholder: '怎么收场' },
                { key: 'use', label: '作用', placeholder: '推进什么' },
                { key: 'avoid', label: '忌', placeholder: '最容易写崩的地方' }
              ]}
              onChange={(list) => patch('villains', list)}
              addLabel="新增反派"
              emptyItem={{ name: '新反派', role: '', motive: '', voice: '', exit: '', use: '', avoid: '' }}
              onCopy={copy}
              action={onAddVillain ? { label: '加到画布', onClick: onAddVillain } : undefined}
            />
          ) : null}

          {tab === 'name' ? (
            <>
              <div className="tag-wrap">
                {nameGroups.map((g, i) => (
                  <span
                    key={g.id || i}
                    className={'tag' + (nameGroup && g.id === nameGroup.id ? ' on' : '')}
                    onClick={() => {
                      setNameGroupId(g.id)
                      setNameEdit(false)
                    }}
                  >
                    {g.name}
                  </span>
                ))}
                <span className="tag tag-add" onClick={addNameGroup}>
                  + 分组
                </span>
              </div>

              <div className="lib-edit-row">
                <button className="ws-mini" onClick={pickNames}>
                  随机 5 个
                </button>
                <button className="ws-mini" onClick={() => setNameEdit((v) => !v)}>
                  {nameEdit ? '完成' : '编辑'}
                </button>
                <input
                  className="lib-input"
                  value={newName}
                  placeholder="输入新名字，回车添加"
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addName()
                  }}
                />
                <button className="ws-mini" onClick={addName}>
                  添加
                </button>
              </div>

              <div className="tag-wrap">
                {(nameGroup ? nameGroup.items || [] : []).map((n, i) => (
                  <span
                    key={`${n}-${i}`}
                    className={'tag' + (nameEdit ? ' tag-del' : '')}
                    onClick={() => (nameEdit ? removeName(i) : copy(n))}
                  >
                    {n}
                    {nameEdit ? ' ×' : ''}
                  </span>
                ))}
              </div>
            </>
          ) : null}

          {!['tags', 'genre', 'gf', 'villain', 'name'].includes(tab) ? (
            <button
              className="ws-mini lib-add"
              onClick={tab === 'emotion' ? addEmotion : tab === 'fight' ? addFight : addMomentum}
            >
              + 新增一条
            </button>
          ) : null}

          {tab === 'emotion' &&
            (lib.emotions || []).map((e, i) => {
              const id = `emotion-${i}`
              const on = editing === id
              if (on) {
                return (
                  <div key={id} className="lib-card editing">
                    <input
                      className="lib-input"
                      value={e.name}
                      onChange={(ev) => updateAt('emotions', i, { ...e, name: ev.target.value })}
                      placeholder="情绪名"
                    />
                    {(e.layers || []).map(([k, v], li) => (
                      <div key={li} className="lib-edit-row">
                        <input
                          className="lib-input k"
                          value={k}
                          onChange={(ev) => {
                            const layers = [...e.layers]
                            layers[li] = [ev.target.value, v]
                            updateAt('emotions', i, { ...e, layers })
                          }}
                        />
                        <input
                          className="lib-input"
                          value={v}
                          onChange={(ev) => {
                            const layers = [...e.layers]
                            layers[li] = [k, ev.target.value]
                            updateAt('emotions', i, { ...e, layers })
                          }}
                          placeholder="怎么写"
                        />
                      </div>
                    ))}
                    <input
                      className="lib-input"
                      value={e.avoid}
                      onChange={(ev) => updateAt('emotions', i, { ...e, avoid: ev.target.value })}
                      placeholder="忌：别写成什么样"
                    />
                    <div className="lib-edit-foot">
                      <button className="ws-mini" onClick={() => removeAt('emotions', i)}>
                        删除
                      </button>
                      <div className="spacer" />
                      <button className="ws-mini" onClick={() => setEditing(null)}>
                        完成
                      </button>
                    </div>
                  </div>
                )
              }
              return (
                <div key={id} className="lib-card" onClick={() => copy(emotionText(e))}>
                  <div className="lib-card-head">
                    <strong>{e.name}</strong>
                    <span
                      className="lib-copy"
                      onClick={(ev) => {
                        ev.stopPropagation()
                        setEditing(id)
                      }}
                    >
                      编辑
                    </span>
                  </div>
                  <div className="lib-rows">
                    {(e.layers || []).map(([k, v], li) => (
                      <div key={li} className="lib-row">
                        <span className="lib-k">{k}</span>
                        <span className="lib-v">{v}</span>
                      </div>
                    ))}
                  </div>
                  {e.avoid ? <div className="lib-avoid">{e.avoid}</div> : null}
                </div>
              )
            })}

          {tab === 'fight' &&
            (lib.fights || []).map((f, i) => {
              const id = `fight-${i}`
              if (editing === id) {
                return (
                  <div key={id} className="lib-card editing">
                    <input
                      className="lib-input"
                      value={f.beat}
                      onChange={(ev) => updateAt('fights', i, { ...f, beat: ev.target.value })}
                      placeholder="节拍名"
                    />
                    <input
                      className="lib-input"
                      value={f.write}
                      onChange={(ev) => updateAt('fights', i, { ...f, write: ev.target.value })}
                      placeholder="写什么"
                    />
                    <input
                      className="lib-input"
                      value={f.avoid}
                      onChange={(ev) => updateAt('fights', i, { ...f, avoid: ev.target.value })}
                      placeholder="忌什么"
                    />
                    <div className="lib-edit-foot">
                      <button className="ws-mini" onClick={() => removeAt('fights', i)}>
                        删除
                      </button>
                      <div className="spacer" />
                      <button className="ws-mini" onClick={() => setEditing(null)}>
                        完成
                      </button>
                    </div>
                  </div>
                )
              }
              return (
                <div key={id} className="lib-card" onClick={() => copy(`${f.beat}\n写：${f.write}\n忌：${f.avoid}`)}>
                  <div className="lib-card-head">
                    <strong>{f.beat}</strong>
                    <span
                      className="lib-copy"
                      onClick={(ev) => {
                        ev.stopPropagation()
                        setEditing(id)
                      }}
                    >
                      编辑
                    </span>
                  </div>
                  <div className="lib-row">
                    <span className="lib-k">写</span>
                    <span className="lib-v">{f.write}</span>
                  </div>
                  {f.avoid ? <div className="lib-avoid">{f.avoid}</div> : null}
                </div>
              )
            })}

          {tab === 'momentum' &&
            (lib.momentum || []).map((m, i) => {
              const id = `momentum-${i}`
              if (editing === id) {
                return (
                  <div key={id} className="lib-card editing">
                    <input
                      className="lib-input"
                      value={m.title}
                      onChange={(ev) => updateAt('momentum', i, { ...m, title: ev.target.value })}
                      placeholder="手法名"
                    />
                    <input
                      className="lib-input"
                      value={m.example}
                      onChange={(ev) => updateAt('momentum', i, { ...m, example: ev.target.value })}
                      placeholder="举例"
                    />
                    <div className="lib-edit-foot">
                      <button className="ws-mini" onClick={() => removeAt('momentum', i)}>
                        删除
                      </button>
                      <div className="spacer" />
                      <button className="ws-mini" onClick={() => setEditing(null)}>
                        完成
                      </button>
                    </div>
                  </div>
                )
              }
              return (
                <div key={id} className="lib-card" onClick={() => copy(`${m.title}：${m.example}`)}>
                  <div className="lib-card-head">
                    <strong>{m.title}</strong>
                    <span
                      className="lib-copy"
                      onClick={(ev) => {
                        ev.stopPropagation()
                        setEditing(id)
                      }}
                    >
                      编辑
                    </span>
                  </div>
                  <div className="lib-row">
                    <span className="lib-k">例</span>
                    <span className="lib-v">{m.example}</span>
                  </div>
                </div>
              )
            })}

          {tab === 'tags' ? (
            <>
              <div className="lib-edit-row">
                <input
                  className="lib-input"
                  value={newTag}
                  placeholder="输入新标签，回车添加"
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newTag.trim()) {
                      patch('tags', [...(lib.tags || []), newTag.trim()])
                      setNewTag('')
                    }
                  }}
                />
                <button
                  className="ws-mini"
                  onClick={() => {
                    if (!newTag.trim()) return
                    patch('tags', [...(lib.tags || []), newTag.trim()])
                    setNewTag('')
                  }}
                >
                  添加
                </button>
              </div>
              <div className="tag-wrap">
                {(lib.tags || []).map((t) => (
                  <span key={t} className="tag" onClick={() => patch('tags', lib.tags.filter((x) => x !== t))}>
                    {t} ×
                  </span>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
