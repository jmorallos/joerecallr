import { createContext, useContext, useMemo, useState } from 'react'

const StudyUiContext = createContext({
  studyActive: false,
  setStudyActive: () => {},
})

export function StudyUiProvider({ children }) {
  const [studyActive, setStudyActive] = useState(false)
  const value = useMemo(
    () => ({ studyActive, setStudyActive }),
    [studyActive],
  )
  return (
    <StudyUiContext.Provider value={value}>{children}</StudyUiContext.Provider>
  )
}

export function useStudyUi() {
  return useContext(StudyUiContext)
}
