import { useEffect, useReducer } from 'react';
import { IDEAS } from './content/ideas';
import {
  hubView,
  ideaViews,
  resultsView,
  scenarioView,
  yearReviewView,
} from './game/selectors';
import { loadGame, reducer, saveGame } from './game/state';
import { HowTo } from './screens/HowTo';
import { Hub } from './screens/Hub';
import { IdeaCollection } from './screens/IdeaCollection';
import { Results } from './screens/Results';
import { Scenario } from './screens/Scenario';
import { SchemeEditor } from './screens/scheme/SchemeEditor';
import { Title } from './screens/Title';
import { YearReview } from './screens/YearReview';

/** Renders the current screen. All game logic lives in src/game/; this only wires views to actions. */
export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, loadGame);

  useEffect(() => {
    saveGame(state);
  }, [state]);

  // Each screen is a new page: start it at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [state.screen]);

  const toHub = () => dispatch({ type: 'goTo', screen: 'hub' });
  const newGame = () => {
    dispatch({ type: 'restart' });
    dispatch({ type: 'start' });
  };

  switch (state.screen) {
    case 'title':
      return (
        <Title
          canContinue={state.started && state.ended === null}
          continueYear={state.world.year}
          onNewGame={newGame}
          onContinue={toHub}
          onHowTo={() => {
            dispatch({ type: 'start' });
            dispatch({ type: 'goTo', screen: 'howTo' });
          }}
        />
      );
    case 'hub':
      return (
        <Hub
          view={hubView(state)}
          onNext={() => dispatch({ type: 'next' })}
          onOpen={(screen) => dispatch({ type: 'goTo', screen })}
          onRestart={() => dispatch({ type: 'restart' })}
          onCloseIdea={() => dispatch({ type: 'dismissIdea' })}
        />
      );
    case 'scheme':
      return (
        <SchemeEditor
          scheme={state.scheme}
          world={state.world}
          budget={state.budget}
          onSave={(scheme) => dispatch({ type: 'saveScheme', scheme })}
          onBack={toHub}
        />
      );
    case 'howTo':
      return <HowTo onBack={toHub} />;
    case 'ideas':
      return <IdeaCollection ideas={ideaViews(state)} total={Object.keys(IDEAS).length} onBack={toHub} />;
    case 'scenario':
      return <Scenario view={scenarioView(state)} onChoose={(choice) => dispatch({ type: 'choose', choice })} />;
    case 'review':
      return <YearReview view={yearReviewView(state)} onNext={() => dispatch({ type: 'continue' })} />;
    case 'results':
      return <Results view={resultsView(state)} onPlayAgain={newGame} />;
  }
}
