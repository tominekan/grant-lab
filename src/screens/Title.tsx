import '../styles/hub.css';

export interface TitleProps {
  canContinue: boolean;
  continueYear: number;
  ideasFound: number;
  ideasTotal: number;
  onNewGame: () => void;
  onContinue: () => void;
}

function PipelineIllustration() {
  return (
    <div className="title-art" aria-hidden="true">
      <span className="title-art__vol">VOL. 1 · ISSUE 1</span>
      <div className="title-art__flow">
        <div className="title-art__box">
          <b className="title-art__tag title-art__tag--navy">(a)</b>Applications
        </div>
        <span className="title-art__line" />
        <i className="title-art__label">random, k = 60</i>
        <span className="title-art__line" />
        <div className="title-art__box">
          <b className="title-art__tag title-art__tag--orange">(b)</b>Experts
        </div>
        <span className="title-art__line" />
        <i className="title-art__label">top, k = 20</i>
        <span className="title-art__line" />
        <div className="title-art__box title-art__box--hot">
          <b className="title-art__tag title-art__tag--orange">(c)</b>Outside experts
        </div>
        <span className="title-art__line title-art__line--dashed" />
        <i className="title-art__label">lottery, k = 8</i>
        <span className="title-art__line title-art__line--dashed" />
        <div className="title-art__funded">Funded</div>
      </div>
      <div className="title-art__stamp">
        <span>PEER</span>
        <span>REVIEWED</span>
        <small>BY YOU</small>
      </div>
    </div>
  );
}

export function Title({ canContinue, continueYear, ideasFound, ideasTotal, onNewGame, onContinue }: TitleProps) {
  return (
    <div className="screen screen--title">
      <div className="title-top">
        <span className="label">A game about how science gets funded</span>
        <span className="label">
          {ideasFound} of {ideasTotal} ideas found
        </span>
      </div>
      <div className="title-body">
        <section className="title-main">
          <h1 className="title-name">Grant Lab</h1>
          <div className="title-rule" aria-hidden="true" />
          <p className="title-sub">
            Run a science funder for ten years. Keep the public’s trust, and make sure you deserve it.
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
          </nav>
        </section>
        <section className="title-aside">
          <PipelineIllustration />
        </section>
      </div>
      <div className="title-foot label">
        <span>Four missions to choose from</span>
        <span>10 years · about 20 minutes</span>
      </div>
    </div>
  );
}
