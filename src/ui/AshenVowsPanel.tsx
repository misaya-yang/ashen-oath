import {
  ASHEN_VOWS,
  MAX_VOW_HEAT,
  OATH_BRANCH_ECHOES,
  VOW_HEAT_MILESTONES,
  computeVowHeat,
  isTrueAetherUnlocked,
  unlockedBranchRewards,
  vowDropBonusPct,
  vowGoldFlipBonusPct,
  vowRank,
} from '../data/v7Endgame';
import {runtime} from '../game/Runtime';
import './ashen-vows.css';

export function AshenVowsPanel({compact = false}: {compact?: boolean}) {
  const c = runtime.campaign;
  if (!c) return null;
  const s = c.state;
  const vows = s.ashenVows ?? {};
  const heat = computeVowHeat(vows);
  const bestHeat = s.vowBestHeat ?? 0;
  const dropBoost = vowDropBonusPct(heat);
  const goldBoost = vowGoldFlipBonusPct(heat);
  const trueAetherReady = isTrueAetherUnlocked(s, vows);
  const branchCount = unlockedBranchRewards(s).length;

  return (
    <section
      className={'v7-vows-panel' + (compact ? ' is-compact' : '')}
      data-ashen-vows
      data-vow-heat={heat}
      aria-label="余烬誓约（0–20 烬度）"
    >
      <header className="v7-vows-head">
        <div>
          <span className="v7-vows-kicker">余烬誓约 · ASHEN VOWS</span>
          <strong className="v7-vows-gauge" data-vow-gauge>
            烬度 <em>{heat}</em> / {MAX_VOW_HEAT}
            {bestHeat > 0 && <small> · 最高 {bestHeat}</small>}
          </strong>
        </div>
        <div className="v7-vows-odds">
          <span>史诗/神话 +{dropBoost}%</span>
          <span>金卡 +{goldBoost}%</span>
          {heat > 0 && (
            <button
              type="button"
              className="v7-vows-clear"
              onClick={() => {
                c.clearAshenVows();
                runtime.publish();
              }}
            >
              清空誓约
            </button>
          )}
        </div>
      </header>

      <div className="v7-vows-meter" aria-hidden="true">
        <i style={{width: `${Math.min(100, (heat / MAX_VOW_HEAT) * 100)}%`}} />
      </div>

      <div className="v7-vows-ladder" aria-label="烬度阶梯回报">
        {VOW_HEAT_MILESTONES.map(m => {
          const claimed = s.claims[m.id] === true;
          const armed = heat >= m.heat;
          return (
            <div
              key={m.id}
              className="v7-vow-step"
              data-milestone={m.heat}
              data-claimed={claimed || undefined}
              data-armed={armed || undefined}
              title={m.rewardLabel}
            >
              <b>{claimed ? '✓ ' : ''}{m.heat} 烬 · {m.title}</b>
              <small>{m.rewardLabel}</small>
            </div>
          );
        })}
      </div>

      <div className="v7-vows-status-row">
        <span data-true-aether-ready={trueAetherReady || undefined}>
          {trueAetherReady ? '✦ 未冠真形·埃瑟已解封（无王之座二阶段复调）' : '○ 开启「复调首领」或集齐 4 大区残响解封未冠真形·埃瑟'}
        </span>
        <span data-branch-completion={`${branchCount}/${OATH_BRANCH_ECHOES.length}`}>
          他线抉择补全 {branchCount}/{OATH_BRANCH_ECHOES.length}
        </span>
      </div>

      <div className="v7-vows-grid" role="group" aria-label="模块化誓约选项">
        {ASHEN_VOWS.map(vow => {
          const rank = vowRank(vows, vow.id);
          const active = rank > 0;
          const heatAdd = vow.heatPerRank * (active ? rank : 1);
          return (
            <button
              key={vow.id}
              type="button"
              className={'v7-vow-card' + (active ? ' is-active' : '')}
              data-vow-id={vow.id}
              data-vow-rank={rank}
              aria-pressed={active}
              onClick={() => {
                c.toggleAshenVow(vow.id);
                runtime.publish();
              }}
            >
              <div className="v7-vow-card-top">
                <span className="v7-vow-tag">{vow.tag}</span>
                <strong>{vow.name}</strong>
                <em className="v7-vow-heat">
                  +{heatAdd} 烬{vow.maxRank > 1 ? ` (${rank}/${vow.maxRank})` : ''}
                </em>
              </div>
              <p className="v7-vow-summary">{vow.summary}</p>
              <small className="v7-vow-counter">破局：{vow.counterplay}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default AshenVowsPanel;
