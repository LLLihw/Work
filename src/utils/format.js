/**
 * 数值格式化工具
 *
 * 用法：在模板中通过全局属性 $fmtVal 调用
 *   {{ $fmtVal(someNumber, 2, '°C') }}  →  "23.45°C" 或 "--"
 *   在 script setup 中直接 import { fmtVal } from '../utils/format'
 */

/**
 * 格式化数值显示
 * @param {*} val         - 原始值
 * @param {number} decimals - 小数位数，默认 2
 * @param {string} suffix  - 单位后缀（仅当值为有效数字时追加）
 * @returns {string}
 */
export function fmtVal(val, decimals = 2, suffix = '') {
  if (val == null || val === '') return '--'
  const num = Number(val)
  // 非数字（如 '正常'、对象等）原样返回
  if (isNaN(num)) return String(val)
  return num.toFixed(decimals) + suffix
}

export default fmtVal
