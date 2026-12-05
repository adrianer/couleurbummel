import React, {PropsWithChildren, useReducer} from 'react';

import constants from '../../constants';
import log from '../../log';
import {getGlobalState, persistGlobalState} from '../../storage';
import {Action, ActionKind, GlobalState} from '../../types/state';

/**
 * A global context for user preferences and settings
 */
export const StateContext = React.createContext({
  globalState: constants.defaultState,
  dispatch: (_action => {}) as React.Dispatch<Action>,
});

export const StateContextProvider = ({children}: PropsWithChildren) => {
  const [state, dispatch] = useReducer(
    reducer,
    constants.defaultState,
    defaultState => {
      getGlobalState().then(recoveredState => {
        log.debug('Recovered state from storage', recoveredState);
        dispatch({
          kind: ActionKind.StateLoaded,
          payload: {state: recoveredState},
        });
      });
      return defaultState;
    },
  );

  return (
    <StateContext.Provider value={{globalState: state, dispatch}}>
      {children}
    </StateContext.Provider>
  );
};

const reducer = (state: GlobalState, action: Action) => {
  log.debug('Action:', action);

  const newState: GlobalState = {
    ...state,
    settings: {...state.settings},
    corporationSorting: {...state.corporationSorting},
    favourites: {
      city: new Set(state.favourites.city),
      corporation: new Set(state.favourites.corporation),
    },
    uiState: {...state.uiState},
  };

  const persist = (stateToPersist: GlobalState) => {
    persistGlobalState(stateToPersist).then(() =>
      log.debug('State persisted'),
    );
  };

  switch (action.kind) {
    case ActionKind.StateLoaded: {
      return action.payload.state;
    }
    case ActionKind.SetSortOption: {
      newState.corporationSorting[action.payload.screen] =
        action.payload.sortOption;

      persist(newState);

      return newState;
    }
    case ActionKind.ToggleFavourite: {
      const favouriteId = action.payload.favouriteId;

      if (action.payload.type === 'city') {
        if (newState.favourites.city.has(favouriteId)) {
          newState.favourites.city.delete(favouriteId);
        } else {
          newState.favourites.city.add(favouriteId);
        }
      } else if (action.payload.type === 'corporation') {
        if (newState.favourites.corporation.has(favouriteId)) {
          newState.favourites.corporation.delete(favouriteId);
        } else {
          newState.favourites.corporation.add(favouriteId);
        }
      }

      persist(newState);

      return newState;
    }
    case ActionKind.DrawerItemSelected: {
      newState.uiState.screenName = action.payload.screenName;
      return newState;
    }
    case ActionKind.ThemeSelected: {
      newState.settings.theme = action.payload.theme;
      persist(newState);
      return newState;
    }
  }
  return state;
};
