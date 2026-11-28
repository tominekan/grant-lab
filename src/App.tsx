import { useEffect, useMemo, useReducer } from 'react';
import { IDEAS } from './content/ideas';
import {
  hubView,
  ideaViews,
  missionViews,
  newsItems,
  outcomeView,
  resultsView,
  reviewerTypeViews,
  scenarioView,
} from './game/selectors';
import { loadGame, reducer, saveGame } from './game/state';
import { HowTo } from './screens/HowTo';
import { Hub } from './screens/Hub';
import { IdeaCollection } from './screens/IdeaCollection';
import { MissionSelect } from './screens/MissionSelect';
import { Newsroom } from './screens/Newsroom';
import { Outcome } from './screens/Outcome';
import { Results } from './screens/Results';
import { Reviewers } from './screens/Reviewers';
import { Scenario } from './screens/Scenario';
import { SchemeEditor } from './screens/scheme/SchemeEditor';
import { Title } from './screens/Title';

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

  const missions = useMemo(() => missionViews(), []);
  const ideasTotal = Object.keys(IDEAS).length;
  const toHub = () => dispatch({ type: 'goTo', screen: 'hub' });
  const newGame = () => {
    dispatch({ type: 'restart' });
    dispatch({ type: 'goTo', screen: 'mission' });
  };

  switch (state.screen) {
    case 'title':
      return (
        <Title
          canContinue={state.mission !== null && state.ended === null}
          continueYear={state.world.year}
          ideasFound={state.ideasUnlocked.length}
          ideasTotal={ideasTotal}
          onNewGame={newGame}
          onContinue={toHub}
        />
      );
    case 'mission':
      return (
        <MissionSelect
          missions={missions}
          onStart={(mission) => dispatch({ type: 'chooseMission', mission })}
          onBack={() => dispatch({ type: 'goTo', screen: 'title' })}
        />
      );
    case 'hub':
      return (
        <Hub
          view={hubView(state)}
          onNext={() => dispatch({ type: 'next' })}
          onOpen={(screen) => dispatch({ type: 'goTo', screen })}
          onRestart={() => dispatch({ type: 'restart' })}
        />
      );
    case 'scheme':
      return (
        <SchemeEditor
          scheme={state.scheme}
          world={state.world}
          budget={state.budget}
          year={state.world.year}
          onSave={(scheme) => dispatch({ type: 'saveScheme', scheme })}
          onBack={toHub}
        />
      );
    case 'howTo':
      return <HowTo onBack={toHub} />;
    case 'reviewers':
      return (
        <Reviewers
          types={reviewerTypeViews(state)}
          onBack={toHub}
          onEditScheme={() => dispatch({ type: 'goTo', screen: 'scheme' })}
        />
      );
    case 'ideas':
      return <IdeaCollection ideas={ideaViews(state)} total={ideasTotal} onBack={toHub} />;
    case 'newsroom':
      return <Newsroom items={newsItems(state)} onBack={toHub} />;
    case 'scenario':
      return <Scenario view={scenarioView(state)} onChoose={(choice) => dispatch({ type: 'choose', choice })} />;
    case 'outcome':
      return <Outcome view={outcomeView(state)} onNext={() => dispatch({ type: 'continue' })} />;
    case 'results':
      return <Results view={resultsView(state)} onPlayAgain={newGame} />;
  }
}
