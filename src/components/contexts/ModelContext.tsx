import React, {PropsWithChildren, useState} from 'react';

import database from '../../../resources/database.json';
import {CouleurbummelModel} from '../../model/model';

/**
 * Context providing the model bundled with the app.
 *
 * On Android the data is generated from the local Firebase offline cache
 * (`couleurbummel.db`, table `serverCache`) into `resources/database.json`.
 * No online database is contacted at runtime.
 */
export const ModelContext = React.createContext(new CouleurbummelModel());

export const ModelContextProvider = ({children}: PropsWithChildren) => {
  const [model] = useState(() => new CouleurbummelModel(database));

  return (
    <ModelContext.Provider value={model}>{children}</ModelContext.Provider>
  );
};
