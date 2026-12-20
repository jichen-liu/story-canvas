/**
 * 统一个字字口径：去掉所有空白字符后计数，标点、数字、英文字母都算。
 * 和番茄后台接近（番茄计字含标点，不含空格换行）。
 */
export function countWords(text) {
  if (!text) return 0
  const matched = String(text).match(/[^\s]/g)
  return matched ? matched.length : 0
}
