import { useState, useCallback } from 'react'
import {
  Card,
  Button,
  message,
  Modal,
  Descriptions,
  Space,
  Divider,
  Typography
} from 'antd'
import {
  DownloadOutlined,
  CloudUploadOutlined,
  CloudDownloadOutlined,
  InfoCircleOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons'

const { Text, Title } = Typography

/**
 * 设置页 — 数据导出、备份恢复、关于
 */
function Settings(): React.ReactElement {
  const [exporting, setExporting] = useState(false)
  const [backingUp, setBackingUp] = useState(false)
  const [restoring, setRestoring] = useState(false)

  // 导出CSV
  const handleExportCSV = useCallback(async (): Promise<void> => {
    setExporting(true)
    try {
      const csv = await window.electronAPI.exportCSV()
      // 创建下载链接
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

  // 备份数据库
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

  // 恢复数据库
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

  return (
    <div>
      {/* 数据管理 */}
      <Card title="💾 数据管理" style={{ marginBottom: 16 }}>
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {/* 导出CSV */}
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

          {/* 备份 */}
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

          {/* 恢复 */}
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
