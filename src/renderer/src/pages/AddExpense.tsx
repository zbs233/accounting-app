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

/**
 * 记账页 — APP首页，核心功能
 * 用户可以输入金额、选择分类、选择日期、填写备注，然后保存
 */
function AddExpense(): React.ReactElement {
  // 金额
  const [amount, setAmount] = useState<number | null>(null)
  // 一级分类列表
  const [mainCategories, setMainCategories] = useState<string[]>([])
  // 当前选中的一级分类
  const [selectedMain, setSelectedMain] = useState<string | undefined>(undefined)
  // 当前一级分类对应的二级小类列表
  const [subCategories, setSubCategories] = useState<string[]>([])
  // 当前选中的二级分类
  const [selectedSub, setSelectedSub] = useState<string | undefined>(undefined)
  // 日期（默认今天）
  const [date, setDate] = useState<Dayjs>(dayjs())
  // 备注
  const [note, setNote] = useState('')
  // 保存中状态
  const [saving, setSaving] = useState(false)

  // 页面加载时从数据库获取一级分类列表
  useEffect(() => {
    async function loadCategories(): Promise<void> {
      try {
        const categories = await window.electronAPI.getCategories()
        // 提取不重复的一级分类
        const mains = [...new Set(categories.map(c => c.name))]
        setMainCategories(mains)
      } catch {
        message.error('加载分类失败')
      }
    }
    loadCategories()
  }, [])

  // 当选中一级分类变化时，加载对应的二级小类
  const handleMainChange = useCallback(async (value: string): Promise<void> => {
    setSelectedMain(value)
    setSelectedSub(undefined) // 清空之前选的二级分类
    try {
      const subs = await window.electronAPI.getSubCategories(value)
      setSubCategories(subs)
    } catch {
      message.error('加载小类失败')
    }
  }, [])

  // 金额变化时的校验：限制2位小数
  const handleAmountChange = useCallback((value: number | null): void => {
    if (value !== null) {
      // 保留2位小数
      setAmount(Math.round(value * 100) / 100)
    } else {
      setAmount(null)
    }
  }, [])

  // 保存按钮点击
  const handleSave = useCallback(async (): Promise<void> => {
    // 校验必填项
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

    setSaving(true)
    try {
      await window.electronAPI.addExpense({
        amount,
        categoryMain: selectedMain,
        categorySub: selectedSub,
        date: date.format('YYYY-MM-DD'),
        note: note.trim()
      })
      message.success('记账成功！')

      // 重置表单，方便记下一笔
      setAmount(null)
      setSelectedMain(undefined)
      setSelectedSub(undefined)
      setSubCategories([])
      setDate(dayjs())
      setNote('')
    } catch {
      message.error('保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }, [amount, selectedMain, selectedSub, date, note])

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        {/* 金额输入 */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 6, fontSize: 14, color: '#666' }}>金额（元）</div>
          <InputNumber
            style={{ width: '100%' }}
            size="large"
            placeholder="请输入消费金额"
            value={amount}
            onChange={handleAmountChange}
            min={0.01}
            max={999999.99}
            precision={2}
            prefix="¥"
            addonAfter="元"
          />
        </div>

        {/* 一级分类选择 */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 6, fontSize: 14, color: '#666' }}>消费分类</div>
          <Select
            style={{ width: '100%' }}
            size="large"
            placeholder="选择一级分类"
            value={selectedMain}
            onChange={handleMainChange}
            options={mainCategories.map(name => ({
              label: name,
              value: name
            }))}
          />
        </div>

        {/* 二级分类选择（仅当选中一级分类后显示） */}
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

        {/* 日期选择 */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 6, fontSize: 14, color: '#666' }}>消费日期</div>
          <DatePicker
            style={{ width: '100%' }}
            size="large"
            value={date}
            onChange={(d) => d && setDate(d)}
            allowClear={false}
          />
        </div>

        {/* 备注输入 */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 6, fontSize: 14, color: '#666' }}>备注（可选）</div>
          <TextArea
            placeholder="例如：和同事聚餐"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={100}
            showCount
            rows={2}
          />
        </div>
      </Card>

      {/* 保存按钮 */}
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
