import React, { createContext, useContext, useState, ReactNode } from 'react';

interface SliderEditHandlers {
  onConfirm: () => void;
  onCancel: () => void;
}

interface SliderEditContextType {
  isEditing: boolean;
  handlers: SliderEditHandlers | null;
  setEditing: (handlers: SliderEditHandlers | null) => void;
}

const SliderEditContext = createContext<SliderEditContextType | undefined>(undefined);

export const SliderEditProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [handlers, setHandlers] = useState<SliderEditHandlers | null>(null);
  return (
    <SliderEditContext.Provider value={{ isEditing: handlers !== null, handlers, setEditing: setHandlers }}>
      {children}
    </SliderEditContext.Provider>
  );
};

export const useSliderEdit = () => {
  const ctx = useContext(SliderEditContext);
  if (!ctx) return null;
  return ctx;
};
