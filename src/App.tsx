import './i18n';

import {ThemeProvider} from '@rneui/themed';
import React, {PropsWithChildren, useContext, useMemo} from 'react';
import {SafeAreaProvider} from 'react-native-safe-area-context';

import {StateContext, StateContextProvider} from './components/contexts/GlobalStateContext';
import {ModelContextProvider} from './components/contexts/ModelContext';
import {UserLocationContextProvider} from './components/contexts/UserLocationContext';
import {Navigation} from './components/navigation/Navigation';
import {useAppThemeMode} from './style/themeMode';
import {theme} from './style/themes';

const ThemedThemeProvider = ({children}: PropsWithChildren) => {
  const {globalState} = useContext(StateContext);
  const themeMode = useAppThemeMode(globalState.settings.theme);
  const themedTheme = useMemo(() => ({...theme, mode: themeMode}), [themeMode]);

  return <ThemeProvider theme={themedTheme}>{children}</ThemeProvider>;
};

const App = () => (
  <SafeAreaProvider>
    <StateContextProvider>
      <UserLocationContextProvider>
        <ModelContextProvider>
          <ThemedThemeProvider>
            <Navigation />
          </ThemedThemeProvider>
        </ModelContextProvider>
      </UserLocationContextProvider>
    </StateContextProvider>
  </SafeAreaProvider>
);

export default App;
