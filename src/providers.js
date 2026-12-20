// 内置服务商预设：都是 OpenAI 兼容接口，买家选一个填 Key 就能用
export const PROVIDERS = [
  {
    id: 'relay',
    name: '作者中转',
    baseUrl: 'http://127.0.0.1:8787/v1',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    note: '买了激活码：填中转地址，Key 填激活码',
    keySite: '',
    keyLabel: '激活码'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    note: '便宜、长文稳，国内直连',
    keySite: 'platform.deepseek.com'
  },
  {
    id: 'qwen',
    name: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen-plus', 'qwen-max', 'qwen-turbo'],
    note: '阿里云百炼，有免费额度',
    keySite: 'bailian.console.aliyun.com'
  },
  {
    id: 'kimi',
    name: 'Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k'],
    note: '长上下文，中文顺',
    keySite: 'platform.moonshot.cn'
  },
  {
    id: 'zhipu',
    name: '智谱 GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-4-plus', 'glm-4-flash'],
    note: 'glm-4-flash 有免费额度',
    keySite: 'bigmodel.cn'
  },
  {
    id: 'siliconflow',
    name: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    models: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct'],
    note: '一家聚合多家模型',
    keySite: 'cloud.siliconflow.cn'
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o'],
    note: '需要海外网络与外币卡',
    keySite: 'platform.openai.com'
  },
  {
    id: 'local',
    name: '本地网关',
    baseUrl: '',
    models: [],
    note: 'LM Studio / Ollama / 自建代理，填本机地址',
    keySite: ''
  }
]

export const DEFAULT_MODEL = 'deepseek-chat'
