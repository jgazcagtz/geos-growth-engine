import type { CSSProperties } from 'react';
import { Compass } from 'lucide-react';
import { ApolloBadge } from '../../brand/ApolloBadge';
import { useEngine } from '../../../state/EngineContext';

const QUESTION_KEYS = ['who', 'why', 'what', 'which'] as const;

const DETERMINISTIC_KEYS = ['1', '2', '3', '4', '5', '6'] as const;
const AI_KEYS = ['1', '2', '3', '4', '5', '6'] as const;
const CAPABILITY_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const;

export function OrchestratorNode() {
  const { learnings, sim, t } = useEngine();
  const processing = sim.status === 'running' && sim.activeNode === 'orchestrator';

  return (
    <>
      <div className="node-head">
        <span className="node-head-icon">
          <Compass size={13} aria-hidden />
        </span>
        <div>
          <div className="node-title">{t('n.orch')}</div>
          <div className="node-sub">{t('n.orch.s')}</div>
        </div>
        {learnings.length > 0 ? (
          <span className="node-tag node-tag--accent">{learnings.length} learnings</span>
        ) : (
          <span className="node-tag">core</span>
        )}
      </div>
      <div className="orch-intent">
        <ApolloBadge variant="mini" />
        <span>{t('orch.intent.banner')}</span>
      </div>

      <div className="node-body">
        <div className={`q-grid${processing ? ' q-grid--processing' : ''}`}>
          {QUESTION_KEYS.map((k, i) => (
            <div
              key={k}
              className="q-row"
              style={{ '--i': i } as CSSProperties}
              title={t(`orch.${k}.full`)}
            >
              <span className="q-key">{k.toUpperCase()}</span>
              <span className="q-val">
                <strong>{t(`orch.${k}.h`)}</strong>
                <br />
                {t(`orch.${k}.s`)}
              </span>
            </div>
          ))}
        </div>

        <div className={`split${processing ? ' split--processing' : ''}`}>
          <div className="split-col split-col--det">
            <h4>{t('orch.det.h')}</h4>
            <ul>
              {DETERMINISTIC_KEYS.map((k, i) => (
                <li key={k} style={{ '--j': i } as CSSProperties}>
                  {t(`orch.det.${k}`)}
                </li>
              ))}
            </ul>
          </div>
          <div className="split-col split-col--ai">
            <h4>{t('orch.ai.h')}</h4>
            <ul>
              {AI_KEYS.map((k, i) => (
                <li key={k} style={{ '--j': i } as CSSProperties}>
                  {t(`orch.ai.${k}`)}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="cap-grid">
          {CAPABILITY_KEYS.map((k) => (
            <span key={k} className="cap-chip">
              {t(`orch.cap.${k}`)}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
