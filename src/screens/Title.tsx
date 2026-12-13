import '../styles/hub.css';

export interface TitleProps {
  canContinue: boolean;
  continueYear: number;
  onNewGame: () => void;
  onContinue: () => void;
  onHowTo: () => void;
}

function PipelineIllustration() {
  return (
    <div className="title-art" aria-hidden="true">
      <div className="title-art__flow">
        <div className="title-art__box">Applications</div>
        <span className="title-art__line" />
        <i className="title-art__label">everyone</i>
        <span className="title-art__line" />
        <div className="title-art__box">General Population</div>
        <span className="title-art__line" />
        <i className="title-art__label">best</i>
        <span className="title-art__line" />
        <div className="title-art__box title-art__box--hot">Relevant Experts</div>
        <span className="title-art__line title-art__line--dashed" />
        <i className="title-art__label">lottery</i>
        <span className="title-art__line title-art__line--dashed" />
        <div className="title-art__funded">Funded</div>
      </div>
      <div className="title-art__stamp">
        <span>PEER</span>
        <span>REVIEWED</span>
      </div>
    </div>
  );
}

export function Title({ canContinue, continueYear, onNewGame, onContinue, onHowTo }: TitleProps) {
  return (
    <div className="screen screen--title">
      <div className="title-body">
        <section className="title-main">
          <h1 className="title-name">Grant Lab</h1>
          <div className="title-rule" aria-hidden="true" />
          <p className="title-sub">
            Decide which science gets funded for ten years, without losing the public’s trust.
          </p>
          <nav className="title-menu" aria-label="Main menu">
            <button type="button" className="title-menu__primary" onClick={onNewGame}>
              <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true" focusable="false">
                <path d="M1 1l8 5-8 5z" fill="currentColor" />
              </svg>
              <span>New game</span>
            </button>
            {canContinue && (
              <button type="button" className="title-menu__item" onClick={onContinue}>
                <span>Continue</span>
                <small>Year {continueYear} of 10</small>
              </button>
            )}
            <button type="button" className="title-menu__item" onClick={onHowTo}>
              <span>How to Play</span>
            </button>
          </nav>
        </section>
        <section className="title-aside">
          <PipelineIllustration />
        </section>
      </div>
    </div>
  );
}
