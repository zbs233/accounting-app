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

// 一级分类的颜色映射（和统计页保持一致）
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

function getCategoryColor(name: string): string {
  return CATEGORY_COLORS[name] || '#1677ff'
}

/**
 * 设置页 — 数据导出、备份恢复、分类管理、关于
 */
function Settings(): React.ReactElement {
  const navigate = useNavigate()

  // ====== 数据管理状态 ======
  const [exporting, setExporting] = useState(false)
  const [backingUp, setBackingUp] = useState(false)
  const [restoring, setRestoring] = useState(false)

  // ====== 分类管理状态 ======
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [mainCategory, setMainCategory] = useState('')
  const [subCategory, setSubCategory] = useState('')
  const [isNewMain, setIsNewMain] = useState(false)
  const [newMainName, setNewMainName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editMain, setEditMain] = useState('')
  const [editSub, setEditSub] = useState('')
  const [editIsNewMain, setEditIsNewMain] = useState(false)
  const [editNewMainName, setEditNewMainName] = useState('')
  const [saving, setSaving] = useState(false)
  const [editSaving, setEditSaving] = useState(false)

  // 加载分类列表
  const loadCategories = useCallback(async (): Promise<void> => {
    const cats = await window.electronAPI.getCategories()
    setCategories(cats)
  }, [])

  // 打开弹窗时加载数据
  useEffect(() => {
    if (modalOpen) {
      loadCategories()
    }
  }, [modalOpen, loadCategories])

  // 获取已有的一级分类列表（去重）
  const mainCategories = [...new Set(categories.map(c => c.name))]

  // ====== 添加分类 ======
  const handleAddCategory = useCallback(async (): Promise<void> => {
    const name = isNewMain ? newMainName.trim() : mainCategory
    const sub = subCategory.trim()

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
        // 重置表单
        setMainCategory('')
        setSubCategory('')
        setIsNewMain(false)
        setNewMainName('')
        await loadCategories()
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
    // 先检查是不是该一级分类下的最后一个二级分类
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
        // 如果正在编辑的是这条记录，取消编辑状态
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
  const startEdit = useCallback((record: CategoryItem): void => {
    setEditingId(record.id)
    // 判断该一级分类是否在已有列表中
    if (mainCategories.includes(record.name)) {
      setEditMain(record.name)
      setEditIsNewMain(false)
      setEditNewMainName('')
    } else {
      setEditMain('')
      setEditIsNewMain(true)
      setEditNewMainName(record.name)
    }
    setEditSub(record.sub_name)
  }, [mainCategories])

  const cancelEdit = useCallback((): void => {
    setEditingId(null)
    setEditMain('')
    setEditSub('')
    setEditIsNewMain(false)
    setEditNewMainName('')
  }, [])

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
  const handleExportCSV = useCallback(async (): Promise<void> => {
    setExporting(true)
    try {
      const csv = await window.electronAPI.exportCSV()
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `黑马记账_${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      message.success('导出成功！文件已下载')
    } catch {
      message.error('导出失败')
    } finally {
      setExporting(false)
    }
  }, [])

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

  const handleRestore = useCallback((): void => {
    Modal.confirm({
      title: '⚠️ 恢复数据',
      icon: <ExclamationCircleOutlined />,
      content: '恢复将从备份文件还原数据。当前的所有数据将被替换，确定继续吗？',
      okText: '确定恢复',
      cancelText: '取消',
      okType: 'danger',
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

  // ====== 表格列定义 ======
  const columns = [
    {
      title: '一级分类',
      dataIndex: 'name',
      key: 'name',
      width: 100,
      render: (text: string, record: CategoryItem) => {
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
        return <Tag color={getCategoryColor(text)}>{text}</Tag>
      }
    },
    {
      title: '二级分类',
      dataIndex: 'sub_name',
      key: 'sub_name',
      render: (text: string, record: CategoryItem) => {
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
        return (
          <Space size={4}>
            <span>{text}</span>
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
        return (
          <Space size="small">
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => startEdit(record)}
              disabled={editingId !== null || isPreset}
              title={isPreset ? '预设分类不能修改' : '编辑分类'}
            />
            <Popconfirm
              title={isPreset ? '预设分类不能删除' : '确定删除此分类？'}
              description={isPreset ? undefined : '已有账单记录不受影响'}
              onConfirm={() => handleDeleteCategory(record.id)}
              okText="确定"
              cancelText="取消"
              disabled={isPreset}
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
      {/* 数据管理 */}
      <Card title="💾 数据管理" style={{ marginBottom: 16 }}>
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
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
              loading={exporting}
            >
              导出CSV文件
            </Button>
          </div>

          <Divider style={{ margin: '8px 0' }} />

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
              danger
            >
              从备份恢复
            </Button>
          </div>
        </Space>
      </Card>

      {/* 分类管理 */}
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

      {/* 分类管理弹窗 */}
      <Modal
        title="📂 管理消费分类"
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false)
          cancelEdit()
          // 重置添加表单
          setMainCategory('')
          setSubCategory('')
          setIsNewMain(false)
          setNewMainName('')
        }}
        footer={null}
        width={500}
        destroyOnClose
      >
        {/* 添加新分类 */}
        <div style={{
          background: '#fafafa',
          padding: 12,
          borderRadius: 8,
          marginBottom: 16
        }}>
          <Text strong style={{ fontSize: 13, marginBottom: 8, display: 'block' }}>
            添加新分类
          </Text>
          <Space direction="vertical" style={{ width: '100%' }} size="small">
            {/* 一级分类 */}
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>一级分类：</Text>
              {!isNewMain ? (
                <Select
                  value={mainCategory || undefined}
                  onChange={(val) => {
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
                    { label: '➕ 新增大类...', value: '__new__' }
                  ]}
                />
              ) : (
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

            {/* 二级分类 */}
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>二级分类：</Text>
              <Input
                value={subCategory}
                onChange={e => setSubCategory(e.target.value)}
                placeholder="输入小类名称，如：健身"
                style={{ width: '100%' }}
                onPressEnter={handleAddCategory}
              />
            </div>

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

        {/* 已有分类列表 */}
        <Text strong style={{ fontSize: 13, marginBottom: 8, display: 'block' }}>
          已有分类（点击编辑/删除按钮操作）
        </Text>
        <Table
          columns={columns}
          dataSource={categories}
          rowKey="id"
          size="small"
          pagination={false}
          scroll={{ y: 300 }}
        />
      </Modal>

      {/* 休闲小游戏 */}
      <Card title="🎮 休闲小游戏" style={{ marginBottom: 16 }}>
        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
          工作之余放松一下，小游戏和记账功能互不影响
        </Text>
        <Button
          icon={<span>🐍</span>}
          onClick={() => navigate('/snake')}
        >
          贪吃蛇
        </Button>
      </Card>

      {/* 关于 */}
      <Card title="ℹ️ 关于">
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
