/**
 * 设置页 — 数据管理 + 分类管理 + 关于
 *
 * 这个页面有三个功能区域：
 *   1. 💾 数据管理：导出 CSV、备份数据库、恢复数据
 *   2. 📂 分类管理：弹窗中增删改消费分类（预设分类受保护）
 *   3. 🎮 休闲小游戏：贪吃蛇入口
 *   4. ℹ️ 关于：App 信息展示
 *
 * 注：这个文件较大（~600行），未来可考虑把分类管理弹窗拆成独立组件。
 */

import { useState, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Card,
  Button,
  message,
  Modal,
  Descriptions,
  Space,
  Divider,
  Typography,
  Table,
  Select,
  Input,
  Tag,
  Popconfirm
} from 'antd'
import {
  DownloadOutlined,
  CloudUploadOutlined,
  CloudDownloadOutlined,
  InfoCircleOutlined,
  ExclamationCircleOutlined,
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
  TagsOutlined
} from '@ant-design/icons'

const { Text, Title } = Typography

/**
 * 分类颜色映射 — 给 Tag 标签分配颜色
 *
 * 注：这里的颜色值和 Bills/Stats 里的不完全一致（是浅色风格），
 * 建议将来统一为一份共享常量。
 */
const CATEGORY_COLORS: Record<string, string> = {
  '餐饮': '#ff6b6b',
  '交通': '#4ecdc4',
  '购物': '#45b7d1',
  '住房': '#96ceb4',
  '娱乐': '#ffeaa7',
  '医疗': '#dfe6e9',
  '教育': '#a29bfe',
  '通讯': '#fd79a8',
  '服饰': '#e056a0',
  '其他': '#636e72'
}

/** 根据分类名获取颜色，找不到用默认蓝色 */
function getCategoryColor(name: string): string {
  return CATEGORY_COLORS[name] || '#1677ff'
}

function Settings(): React.ReactElement {
  const navigate = useNavigate()

  // ====== 数据管理相关状态 ======
  const [exporting, setExporting] = useState(false)    // 正在导出 CSV
  const [backingUp, setBackingUp] = useState(false)    // 正在备份
  const [restoring, setRestoring] = useState(false)    // 正在恢复

  // ====== 分类管理相关状态 ======
  const [categories, setCategories] = useState<CategoryItem[]>([])   // 所有分类数据
  const [modalOpen, setModalOpen] = useState(false)                   // 弹窗是否打开

  // 添加分类表单
  const [mainCategory, setMainCategory] = useState('')       // 一级分类（下拉选择）
  const [subCategory, setSubCategory] = useState('')         // 二级分类（输入框）
  const [isNewMain, setIsNewMain] = useState(false)          // 是否正在新建一级分类
  const [newMainName, setNewMainName] = useState('')         // 新一级分类的名字
  const [saving, setSaving] = useState(false)                // 添加中

  // 编辑分类表单
  const [editingId, setEditingId] = useState<number | null>(null)  // 正在编辑的分类 ID，null = 没有在编辑
  const [editMain, setEditMain] = useState('')                     // 编辑中的一级分类
  const [editSub, setEditSub] = useState('')                       // 编辑中的二级分类
  const [editIsNewMain, setEditIsNewMain] = useState(false)        // 编辑中的是否是新大类
  const [editNewMainName, setEditNewMainName] = useState('')       // 编辑中的新大类名称
  const [editSaving, setEditSaving] = useState(false)              // 编辑保存中

  // ---- 加载分类列表 ----
  const loadCategories = useCallback(async (): Promise<void> => {
    const cats = await window.electronAPI.getCategories()
    setCategories(cats)
  }, [])

  // 弹窗打开时才加载分类数据（懒加载，省一次请求）
  useEffect(() => {
    if (modalOpen) {
      loadCategories()
    }
  }, [modalOpen, loadCategories])

  // 提取不重复的一级分类名（用于下拉框选项）
  const mainCategories = [...new Set(categories.map(c => c.name))]

  // ====== 添加分类 ======
  const handleAddCategory = useCallback(async (): Promise<void> => {
    // 如果是"新增大类"模式用输入的 newMainName，否则用下拉选的值
    const name = isNewMain ? newMainName.trim() : mainCategory
    const sub = subCategory.trim()

    // 表单校验
    if (!name) {
      message.warning('请输入或选择一级分类')
      return
    }
    if (!sub) {
      message.warning('请输入二级分类名称')
      return
    }

    setSaving(true)
    try {
      const result = await window.electronAPI.addCategory({ name, subName: sub })
      if (result.success) {
        message.success('分类添加成功')
        // 清空表单，方便再添加下一个
        setMainCategory('')
        setSubCategory('')
        setIsNewMain(false)
        setNewMainName('')
        await loadCategories()  // 刷新列表
      } else {
        message.error(result.error || '添加失败')
      }
    } catch {
      message.error('添加失败')
    } finally {
      setSaving(false)
    }
  }, [isNewMain, newMainName, mainCategory, subCategory, loadCategories])

  // ====== 删除分类 ======
  const handleDeleteCategory = useCallback(async (id: number): Promise<void> => {
    // 安全检查：如果是该一级分类下的最后一个二级分类，不让删
    // 防止用户把这个大类整个删没了——至少保留一个
    const target = categories.find(c => c.id === id)
    if (target) {
      const sameMainCount = categories.filter(c => c.name === target.name).length
      if (sameMainCount <= 1) {
        message.warning('这是该大类下的最后一个分类，不能删除（至少保留一个）')
        return
      }
    }

    try {
      const result = await window.electronAPI.deleteCategory(id)
      if (result.success) {
        message.success('分类已删除（已有账单记录不受影响）')
        // 如果正在编辑的就是被删的这条，退出编辑状态
        if (editingId === id) {
          cancelEdit()
        }
        await loadCategories()
      } else {
        message.error(result.error || '删除失败')
      }
    } catch {
      message.error('删除失败')
    }
  }, [categories, editingId, loadCategories])

  // ====== 编辑分类 ======
  // 点击某行的"编辑"按钮 → 把那一行切换为编辑模式（文字变成输入框）
  const startEdit = useCallback((record: CategoryItem): void => {
    setEditingId(record.id)
    // 判断当前一级分类在不在已有列表中
    if (mainCategories.includes(record.name)) {
      // 在列表中：用下拉框选择
      setEditMain(record.name)
      setEditIsNewMain(false)
      setEditNewMainName('')
    } else {
      // 不在列表中（比如某个预设分类名被改了？）→ 用输入框
      setEditMain('')
      setEditIsNewMain(true)
      setEditNewMainName(record.name)
    }
    setEditSub(record.sub_name)
  }, [mainCategories])

  // 取消编辑 → 恢复为只读行
  const cancelEdit = useCallback((): void => {
    setEditingId(null)
    setEditMain('')
    setEditSub('')
    setEditIsNewMain(false)
    setEditNewMainName('')
  }, [])

  // 保存编辑
  const handleUpdateCategory = useCallback(async (): Promise<void> => {
    const name = editIsNewMain ? editNewMainName.trim() : editMain
    const sub = editSub.trim()

    if (!name) {
      message.warning('请输入或选择一级分类')
      return
    }
    if (!sub) {
      message.warning('请输入二级分类名称')
      return
    }
    if (editingId === null) return

    setEditSaving(true)
    try {
      const result = await window.electronAPI.updateCategory({
        id: editingId,
        name,
        subName: sub
      })
      if (result.success) {
        message.success('分类修改成功')
        cancelEdit()
        await loadCategories()
      } else {
        message.error(result.error || '修改失败')
      }
    } catch {
      message.error('修改失败')
    } finally {
      setEditSaving(false)
    }
  }, [editIsNewMain, editNewMainName, editMain, editSub, editingId, cancelEdit, loadCategories])

  // ====== 数据管理 ======

  /** 导出 CSV */
  const handleExportCSV = useCallback(async (): Promise<void> => {
    setExporting(true)
    try {
      const csv = await window.electronAPI.exportCSV()
      // 创建一个 Blob 对象（二进制大文件），加上 UTF-8 BOM 头让 Excel 正确识别中文
      // '﻿' 是 BOM (Byte Order Mark)，告诉 Excel "我是 UTF-8 编码"
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
      // 创建一个下载链接并自动点击
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `黑马记账_${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      // 释放内存
      URL.revokeObjectURL(url)
      message.success('导出成功！文件已下载')
    } catch {
      message.error('导出失败')
    } finally {
      setExporting(false)
    }
  }, [])

  /** 备份数据库 */
  const handleBackup = useCallback(async (): Promise<void> => {
    setBackingUp(true)
    try {
      const result = await window.electronAPI.backupDatabase()
      if (result.success) {
        message.success('备份成功！备份文件已生成')
      }
    } catch {
      message.error('备份失败')
    } finally {
      setBackingUp(false)
    }
  }, [])

  /** 恢复数据库（弹窗确认后执行） */
  const handleRestore = useCallback((): void => {
    // Modal.confirm 是 Ant Design 的确认弹窗，不是系统的 alert
    Modal.confirm({
      title: '⚠️ 恢复数据',
      icon: <ExclamationCircleOutlined />,
      content: '恢复将从备份文件还原数据。当前的所有数据将被替换，确定继续吗？',
      okText: '确定恢复',
      cancelText: '取消',
      okType: 'danger',  // 危险按钮用红色
      onOk: async () => {
        setRestoring(true)
        try {
          const result = await window.electronAPI.restoreDatabase()
          if (result.success) {
            message.success('数据恢复成功！请重新打开APP查看')
          } else {
            message.error(result.error || '恢复失败，备份文件可能不存在')
          }
        } catch {
          message.error('恢复失败')
        } finally {
          setRestoring(false)
        }
      }
    })
  }, [])

  // ====== 分类管理弹窗 — 表格列定义 ======
  // Ant Design Table 的 columns 配置：定义每列怎么显示
  const columns = [
    {
      title: '一级分类',
      dataIndex: 'name',
      key: 'name',
      width: 100,
      // render 函数：自定义单元格内容（不只是显示原始数据）
      render: (text: string, record: CategoryItem) => {
        // 当前行正在编辑 + 用了新大类 → 显示输入框
        if (editingId === record.id && editIsNewMain) {
          return (
            <Input
              size="small"
              value={editNewMainName}
              onChange={e => setEditNewMainName(e.target.value)}
              placeholder="新大类名称"
              style={{ width: 90 }}
            />
          )
        }
        // 当前行正在编辑 → 显示下拉选择框
        if (editingId === record.id) {
          return (
            <Select
              size="small"
              value={editMain}
              onChange={setEditMain}
              style={{ width: 80 }}
              options={mainCategories.map(m => ({ label: m, value: m }))}
            />
          )
        }
        // 普通只读模式 → 显示彩色 Tag 标签
        return <Tag color={getCategoryColor(text)}>{text}</Tag>
      }
    },
    {
      title: '二级分类',
      dataIndex: 'sub_name',
      key: 'sub_name',
      render: (text: string, record: CategoryItem) => {
        // 编辑模式 → 输入框
        if (editingId === record.id) {
          return (
            <Input
              size="small"
              value={editSub}
              onChange={e => setEditSub(e.target.value)}
              placeholder="二级分类名称"
              style={{ width: 90 }}
            />
          )
        }
        // 只读模式 → 分类名 + 预设标签
        return (
          <Space size={4}>
            <span>{text}</span>
            {/* is_preset=1 显示蓝色"预设"徽章，用户一眼看出哪些是系统自带的 */}
            {record.is_preset === 1 && (
              <Tag color="blue" style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px' }}>预设</Tag>
            )}
          </Space>
        )
      }
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: unknown, record: CategoryItem) => {
        // 编辑模式 → 保存 + 取消 按钮
        if (editingId === record.id) {
          return (
            <Space size="small">
              <Button type="link" size="small" onClick={handleUpdateCategory} loading={editSaving}>
                保存
              </Button>
              <Button type="link" size="small" onClick={cancelEdit}>
                取消
              </Button>
            </Space>
          )
        }
        const isPreset = record.is_preset === 1
        // 只读模式 → 编辑 + 删除（预设分类的按钮是灰色不可点）
        return (
          <Space size="small">
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => startEdit(record)}
              disabled={editingId !== null || isPreset}  // 有别的行在编辑 或 是预设 → 禁用
              title={isPreset ? '预设分类不能修改' : '编辑分类'}
            />
            {/* Popconfirm：点删除先弹确认框 */}
            <Popconfirm
              title={isPreset ? '预设分类不能删除' : '确定删除此分类？'}
              description={isPreset ? undefined : '已有账单记录不受影响'}
              onConfirm={() => handleDeleteCategory(record.id)}
              okText="确定"
              cancelText="取消"
              disabled={isPreset}  // 预设分类直接禁用，不会弹确认框
            >
              <Button
                type="link"
                size="small"
                danger
                icon={<DeleteOutlined />}
                disabled={editingId !== null || isPreset}
                title={isPreset ? '预设分类不能删除' : '删除分类'}
              />
            </Popconfirm>
          </Space>
        )
      }
    }
  ]

  return (
    <div>
      {/* ====== 数据管理区域 ====== */}
      <Card title="💾 数据管理" style={{ marginBottom: 16 }}>
        <Space direction="vertical" style={{ width: '100%' }} size="middle">

          {/* 导出 CSV */}
          <div>
            <Text strong>导出账单</Text>
            <div style={{ margin: '4px 0 8px' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                将所有消费记录导出为CSV文件，可用Excel打开查看
              </Text>
            </div>
            <Button
              icon={<DownloadOutlined />}
              onClick={handleExportCSV}
              loading={exporting}  // 导出中按钮转圈
            >
              导出CSV文件
            </Button>
          </div>

          <Divider style={{ margin: '8px 0' }} />

          {/* 备份数据库 */}
          <div>
            <Text strong>备份数据</Text>
            <div style={{ margin: '4px 0 8px' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                创建数据库备份文件，用于数据安全保存
              </Text>
            </div>
            <Button
              icon={<CloudUploadOutlined />}
              onClick={handleBackup}
              loading={backingUp}
            >
              创建备份
            </Button>
          </div>

          <Divider style={{ margin: '8px 0' }} />

          {/* 恢复数据 */}
          <div>
            <Text strong>恢复数据</Text>
            <div style={{ margin: '4px 0 8px' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                从之前的备份文件恢复数据（会覆盖当前数据）
              </Text>
            </div>
            <Button
              icon={<CloudDownloadOutlined />}
              onClick={handleRestore}
              loading={restoring}
              danger  // 危险操作用红色警告
            >
              从备份恢复
            </Button>
          </div>
        </Space>
      </Card>

      {/* ====== 分类管理区域 ====== */}
      <Card title="📂 分类管理" style={{ marginBottom: 16 }}>
        <div style={{ marginBottom: 8 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            当前共 {mainCategories.length} 个大类、{categories.length} 个小类。
            你可以增删改消费分类，删除分类不影响已有账单记录。
          </Text>
        </div>
        <Button
          icon={<TagsOutlined />}
          onClick={() => setModalOpen(true)}
        >
          管理分类
        </Button>
      </Card>

      {/* ====== 分类管理弹窗 ====== */}
      <Modal
        title="📂 管理消费分类"
        open={modalOpen}
        onCancel={() => {
          // 关弹窗 → 重置所有表单状态
          setModalOpen(false)
          cancelEdit()
          setMainCategory('')
          setSubCategory('')
          setIsNewMain(false)
          setNewMainName('')
        }}
        footer={null}           // 不用默认的确定/取消按钮，用自定义的
        width={500}
        destroyOnClose          // 关闭时销毁弹窗内容（下次打开重新渲染）
      >
        {/* —— 添加新分类 —— */}
        <div style={{
          background: '#fafafa',  // 灰色背景区分添加区和列表区
          padding: 12,
          borderRadius: 8,
          marginBottom: 16
        }}>
          <Text strong style={{ fontSize: 13, marginBottom: 8, display: 'block' }}>
            添加新分类
          </Text>
          <Space direction="vertical" style={{ width: '100%' }} size="small">

            {/* 一级分类：下拉选择已有大类 或 输入框新建 */}
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>一级分类：</Text>
              {!isNewMain ? (
                // 不是新建模式 → 下拉选择
                <Select
                  value={mainCategory || undefined}
                  onChange={(val) => {
                    // 选择 "__new__" → 切换到新建模式，显示输入框
                    if (val === '__new__') {
                      setIsNewMain(true)
                      setMainCategory('')
                    } else {
                      setMainCategory(val)
                    }
                  }}
                  placeholder="选择已有大类"
                  style={{ width: '100%' }}
                  options={[
                    ...mainCategories.map(m => ({ label: m, value: m })),
                    { label: '➕ 新增大类...', value: '__new__' }  // 特殊选项：触发新建
                  ]}
                />
              ) : (
                // 新建模式 → 输入框 + 取消按钮
                <Space style={{ width: '100%' }} size="small">
                  <Input
                    value={newMainName}
                    onChange={e => setNewMainName(e.target.value)}
                    placeholder="输入新大类名称，如：运动"
                    style={{ flex: 1 }}
                  />
                  <Button size="small" onClick={() => { setIsNewMain(false); setNewMainName('') }}>
                    取消
                  </Button>
                </Space>
              )}
            </div>

            {/* 二级分类：输入框 */}
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>二级分类：</Text>
              <Input
                value={subCategory}
                onChange={e => setSubCategory(e.target.value)}
                placeholder="输入小类名称，如：健身"
                style={{ width: '100%' }}
                onPressEnter={handleAddCategory}  // 按回车直接提交
              />
            </div>

            {/* 添加按钮 */}
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAddCategory}
              loading={saving}
              block
            >
              添加分类
            </Button>
          </Space>
        </div>

        {/* —— 已有分类列表 —— */}
        <Text strong style={{ fontSize: 13, marginBottom: 8, display: 'block' }}>
          已有分类（点击编辑/删除按钮操作）
        </Text>
        {/* 可编辑表格：行内编辑（点击编辑按钮，当前行变成输入框） */}
        <Table
          columns={columns}
          dataSource={categories}
          rowKey="id"
          size="small"
          pagination={false}       // 不翻页（分类数量有限）
          scroll={{ y: 300 }}      // 超过 300px 高度滚动
        />
      </Modal>

      {/* ====== 休闲小游戏 ====== */}
      <Card title="🎮 休闲小游戏" style={{ marginBottom: 16 }}>
        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
          工作之余放松一下，小游戏和记账功能互不影响
        </Text>
        <Button
          icon={<span>🐍</span>}
          onClick={() => navigate('/snake')}  // 跳转到贪吃蛇页面
        >
          贪吃蛇
        </Button>
      </Card>

      {/* ====== 关于 ====== */}
      <Card title="ℹ️ 关于">
        {/* Descriptions：描述列表组件，适合展示键值对信息 */}
        <Descriptions column={1} size="small">
          <Descriptions.Item label="应用名称">黑马记账</Descriptions.Item>
          <Descriptions.Item label="版本号">1.0.0</Descriptions.Item>
          <Descriptions.Item label="技术方案">Electron + React + TypeScript</Descriptions.Item>
          <Descriptions.Item label="UI框架">Ant Design</Descriptions.Item>
          <Descriptions.Item label="数据库">SQLite（数据存储在本地，不联网）</Descriptions.Item>
          <Descriptions.Item label="图表引擎">ECharts</Descriptions.Item>
        </Descriptions>
      </Card>
    </div>
  )
}

export default Settings
