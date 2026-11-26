import { AiChatPanel, type AiChatPanelProps } from '../../ui/AiChatPanel';

type AiAgentModeProps = Omit<AiChatPanelProps, 'variant' | 'open' | 'onClose'>;

export function AiAgentMode(props: AiAgentModeProps) {
  return (
    <div className="page-wrap" style={{ height: '100%' }}>
      <AiChatPanel variant="full" {...props} />
    </div>
  );
}
