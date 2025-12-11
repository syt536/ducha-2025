import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Col, Form, Input, Modal, Row, Space, Typography, message } from 'antd';
import dayjs from 'dayjs';
import type { ComplaintChannel, CreateComplaintPayload } from '@minyisuqiu/shared';
import {
  ComplaintChannelTabs,
  ComplainerInfoSection,
  ComplaintContentSection,
  ComplaintMetaCard,
} from './components';
import { useAuthStore } from '../../stores/auth.store';
import { createComplaint } from '../../services/complaint';
import { useComplaintStore, buildDraftKey } from '../../stores/complaint.store';
import { useNavigate } from 'react-router-dom';

const { Title, Paragraph } = Typography;

const ComplaintCreatePage: React.FC = () => {
  const [form] = Form.useForm<CreateComplaintPayload>();
  const [activeChannel, setActiveChannel] = useState<ComplaintChannel>('PHONE' as ComplaintChannel);
  const [isSubmittable, setIsSubmittable] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registeredAt, setRegisteredAt] = useState(() => dayjs().format('YYYY-MM-DD HH:mm'));
  const authUser = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const markLatestCreated = useComplaintStore((state) => state.markLatestCreated);
  const removeDraft = useComplaintStore((state) => state.removeDraft);
  const saveDraft = useComplaintStore((state) => state.saveDraft);
  const getDraft = useComplaintStore((state) => state.getDraft);
  const hydrateDrafts = useComplaintStore((state) => state.hydrateDrafts);
  const restoredDraftKeysRef = useRef<Set<string>>(new Set());
  const userId = authUser?.userId ?? 'anonymous';
  const draftKey = useMemo(() => buildDraftKey(userId, activeChannel), [userId, activeChannel]);

  const assignedOrgName = useMemo(() => {
    if (!authUser?.organizationId) {
      return '市局 · 民意感知中心';
    }
    return `当前单位：${authUser.organizationId}`;
  }, [authUser]);

  const handleChannelChange = (channel: ComplaintChannel) => {
    setActiveChannel(channel);
    form.setFieldsValue({ channel });
  };

  const handleFieldsChange = () => {
    const hasErrors = form.getFieldsError().some(({ errors }) => errors.length > 0);
    const { complainantName, content } = form.getFieldsValue([
      'complainantName',
      'content',
    ]) as CreateComplaintPayload;
    const requiredFilled =
      Boolean(complainantName && complainantName.trim().length >= 2) &&
      Boolean(content && content.trim().length >= 10);
    setIsSubmittable(!hasErrors && requiredFilled);
    saveDraft(draftKey, activeChannel, form.getFieldsValue());
  };

  const handleReset = () => {
    form.resetFields();
    setActiveChannel('PHONE' as ComplaintChannel);
    setRegisteredAt(dayjs().format('YYYY-MM-DD HH:mm'));
    setIsSubmittable(false);
    removeDraft(draftKey);
  };

  const handleSubmit = async (values: CreateComplaintPayload) => {
    setSubmitting(true);
    try {
      const payload: CreateComplaintPayload = {
        ...values,
        channel: activeChannel,
      };
      const complaint = await createComplaint(payload);
      markLatestCreated(complaint);
      removeDraft(draftKey);
      message.success(`投诉登记成功，编号：${complaint.complaintNo}`);
      handleReset();
      navigate('/dashboard', { replace: true });
    } catch (error: unknown) {
      const errMessage =
        (error as any)?.response?.data?.message ??
        (error as Error)?.message ??
        '投诉登记失败，请稍后重试';
      message.error(errMessage);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    hydrateDrafts();
  }, [hydrateDrafts]);

  useEffect(() => {
    if (userId === 'anonymous') {
      return;
    }
    const key = draftKey;
    if (restoredDraftKeysRef.current.has(key)) {
      return;
    }
    const draft = getDraft(key);
    if (!draft || !draft.payload) {
      return;
    }
    Modal.confirm({
      title: '检测到草稿',
      content: `存在一份保存于 ${dayjs(draft.savedAt).format('MM-DD HH:mm')} 的草稿，是否恢复？`,
      okText: '恢复草稿',
      cancelText: '放弃',
      onOk: () => {
        form.setFieldsValue({
          ...draft.payload,
          channel: draft.channel,
        });
        setActiveChannel(draft.channel);
        setIsSubmittable(true);
        message.success('已恢复草稿');
      },
      onCancel: () => {
        removeDraft(key);
      },
    });
    restoredDraftKeysRef.current.add(key);
  }, [draftKey, form, getDraft, removeDraft, userId, activeChannel]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!form.isFieldsTouched()) {
        return;
      }
      saveDraft(draftKey, activeChannel, form.getFieldsValue());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [draftKey, activeChannel, form, saveDraft]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!submitting) {
          form.submit();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [form, submitting]);

  useEffect(() => {
    const beforeUnloadHandler = (event: BeforeUnloadEvent) => {
      if (form.isFieldsTouched() && !submitting) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', beforeUnloadHandler);
    return () => window.removeEventListener('beforeunload', beforeUnloadHandler);
  }, [form, submitting]);

  return (
    <div style={{ padding: 24 }}>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <div>
          <Title level={3}>新建投诉</Title>
          <Paragraph type="secondary">
            请根据来电、来信、来访或网络留言的渠道选择对应 Tab，并完整填写投诉人信息与投诉详情。
          </Paragraph>
        </div>

        <Card>
          <ComplaintChannelTabs value={activeChannel} onChange={handleChannelChange} />
          <Form
            form={form}
            layout="vertical"
            initialValues={{ channel: activeChannel }}
            onFieldsChange={handleFieldsChange}
            onFinish={handleSubmit}
          >
            <Form.Item name="channel" hidden initialValue={activeChannel}>
              <Input type="hidden" />
            </Form.Item>

            <Row gutter={24}>
              <Col xs={24} xl={16}>
                <Space direction="vertical" size="large" style={{ width: '100%' }}>
                  <ComplainerInfoSection />
                  <ComplaintContentSection />
                </Space>
              </Col>
              <Col xs={24} xl={8}>
                <ComplaintMetaCard
                  channel={activeChannel}
                  registeredAt={registeredAt}
                  assignedOrgName={assignedOrgName}
                />
              </Col>
            </Row>

            <Space style={{ marginTop: 24 }}>
              <Button
                type="primary"
                htmlType="submit"
                disabled={!isSubmittable}
                loading={submitting}
              >
                保存
              </Button>
              <Button onClick={handleReset}>重置</Button>
            </Space>
          </Form>
        </Card>
      </Space>
    </div>
  );
};

export default ComplaintCreatePage;
