/**
 * 记账页 — App 首页，核心功能
 *
 * 用户在这里录入消费记录：输入金额 → 选分类 → 选日期 → 填备注 → 点保存。
 *
 * 操作流程：
 *   1. 输入消费金额（必填，最多2位小数）
 *   2. 选择一级分类（如"餐饮"）→ 自动加载对应的二级小类（如"早餐""午餐"）
 *   3. 选择二级分类
 *   4. 确认日期（默认今天）
 *   5. 写备注（可选，最多100字）
 *   6. 点"记一笔"保存
 *
 * 保存成功后表单自动清空，方便连续记账。
 */

import React, { useState, useEffect, useCallback } from 'react'
import {
  InputNumber,
  Select,
  DatePicker,
  Input,
  Button,
  message,
  Card
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'

const { TextArea } = Input

function AddExpense(): React.ReactElement {
  // ---- 表单状态 ----
  const [amount, setAmount] = useState<number | null>(null)          // 金额（元）
  const [mainCategories, setMainCategories] = useState<string[]>([]) // 一级分类选项列表
  const [selectedMain, setSelectedMain] = useState<string | undefined>(undefined) // 当前选中的一级分类
  const [subCategories, setSubCategories] = useState<string[]>([])   // 当前一级分类下的二级小类列表
  const [selectedSub, setSelectedSub] = useState<string | undefined>(undefined) // 当前选中的二级分类
  const [date, setDate] = useState<Dayjs>(dayjs())                   // 消费日期，默认今天
  const [note, setNote] = useState('')                                // 备注文字
  const [saving, setSaving] = useState(false)                         // 是否正在保存中（防重复点击）

  // ---- 页面加载：从后端获取一级分类列表 ----
  // useEffect 的第二个参数是 []，意思是"只在第一次加载时执行一次"
  useEffect(() => {
    async function loadCategories(): Promise<void> {
      try {
        const categories = await window.electronAPI.getCategories()
        // 后端返回的是 大类+小类 的完整列表，用 Set 去重得到不重复的 10 个大类名称
        const mains = [...new Set(categories.map(c => c.name))]
        setMainCategories(mains)
      } catch {
        message.error('加载分类失败')
      }
    }
    loadCategories()
  }, [])

  // ---- 一级分类变化 → 加载对应的二级小类 ----
  // 比如用户从"餐饮"切换到"交通"，二级菜单要从 早餐/午餐/... 变成 公交/地铁/...
  const handleMainChange = useCallback(async (value: string): Promise<void> => {
    setSelectedMain(value)
    setSelectedSub(undefined) // 清空之前选的二级，防止选了"早餐"又换成"交通"后还显示"早餐"
    try {
      const subs = await window.electronAPI.getSubCategories(value)
      setSubCategories(subs)
    } catch {
      message.error('加载小类失败')
    }
  }, [])

  // ---- 金额输入处理：自动四舍五入到 2 位小数 ----
  // 比如用户输入 12.345 → 自动变成 12.35
  const handleAmountChange = useCallback((value: number | null): void => {
    if (value !== null) {
      // Math.round(value * 100) / 100 是保留2位小数的经典算法
      setAmount(Math.round(value * 100) / 100)
    } else {
      setAmount(null)
    }
  }, [])

  // ---- 保存按钮：校验 → 调用API → 重置表单 ----
  const handleSave = useCallback(async (): Promise<void> => {
    // 三步校验，缺什么提示什么
    if (!amount || amount <= 0) {
      message.warning('请输入金额')
      return
    }
    if (!selectedMain) {
      message.warning('请选择一级分类')
      return
    }
    if (!selectedSub) {
      message.warning('请选择二级分类')
      return
    }

    setSaving(true)  // 按钮变灰转圈，防止用户狂点
    try {
      await window.electronAPI.addExpense({
        amount,
        categoryMain: selectedMain,
        categorySub: selectedSub,
        date: date.format('YYYY-MM-DD'),  // dayjs 对象 → 字符串 "2026-07-16"
        note: note.trim()                  // 去掉首尾空格
      })
      message.success('记账成功！')

      // 重置表单，方便记下一笔——不用手动清空每个字段
      setAmount(null)
      setSelectedMain(undefined)
      setSelectedSub(undefined)
      setSubCategories([])
      setDate(dayjs())
      setNote('')
    } catch {
      message.error('保存失败，请重试')
    } finally {
      setSaving(false)  // 无论成功失败，都恢复按钮状态
    }
    // useCallback 的依赖数组：这些变量变了才重新创建函数
  }, [amount, selectedMain, selectedSub, date, note])

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>

        {/* ── 金额输入 ── */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 6, fontSize: 14, color: '#666' }}>金额（元）</div>
          <InputNumber
            style={{ width: '100%' }}
            size="large"
            placeholder="请输入消费金额"
            value={amount}
            onChange={handleAmountChange}
            min={0.01}          // 最少 1 分钱
            max={999999.99}     // 最多约 100 万
            precision={2}       // 2 位小数
            prefix="¥"          // 输入框前面显示 ¥
            addonAfter="元"
          />
        </div>

        {/* ── 一级分类选择 ── */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 6, fontSize: 14, color: '#666' }}>消费分类</div>
          <Select
            style={{ width: '100%' }}
            size="large"
            placeholder="选择一级分类"
            value={selectedMain}
            onChange={handleMainChange}
            // 把后端返回的分类名列表转成下拉选项
            options={mainCategories.map(name => ({
              label: name,
              value: name
            }))}
          />
        </div>

        {/* ── 二级分类选择（选了一级才显示）── */}
        {/* 为什么加这个判断？没选一级就显示二级会让用户困惑 */}
        {selectedMain && subCategories.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ marginBottom: 6, fontSize: 14, color: '#666' }}>
              {selectedMain} — 小类
            </div>
            <Select
              style={{ width: '100%' }}
              size="large"
              placeholder={`选择${selectedMain}的具体类别`}
              value={selectedSub}
              onChange={setSelectedSub}
              options={subCategories.map(name => ({
                label: name,
                value: name
              }))}
            />
          </div>
        )}

        {/* ── 日期选择 ── */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 6, fontSize: 14, color: '#666' }}>消费日期</div>
          <DatePicker
            style={{ width: '100%' }}
            size="large"
            value={date}
            onChange={(d) => d && setDate(d)}
            allowClear={false}  // 日期不允许为空
          />
        </div>

        {/* ── 备注输入 ── */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 6, fontSize: 14, color: '#666' }}>备注（可选）</div>
          <TextArea
            placeholder="例如：和同事聚餐"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={100}   // 限制 100 字，防止乱写
            showCount         // 右下角显示字数统计
            rows={2}          // 两行高
          />
        </div>
      </Card>

      {/* ── 保存按钮 ── */}
      {/* block：撑满宽度 */}
      {/* loading：保存中时按钮转圈，防止重复提交 */}
      <Button
        type="primary"
        size="large"
        block
        onClick={handleSave}
        loading={saving}
        style={{ height: 48, fontSize: 16 }}
      >
        记一笔
      </Button>
    </div>
  )
}

export default AddExpense
