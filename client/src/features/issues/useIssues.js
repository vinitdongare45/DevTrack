import { useCallback, useEffect, useState } from 'react'
import { issueApi } from './issueApi'

export function useIssues(params) {
  const key = JSON.stringify(params)
  const [retry, setRetry] = useState(0)
  const [state, setState] = useState({ key: '', data: [], meta: null, error: '' })

  useEffect(() => {
    let active = true
    issueApi.list(JSON.parse(key))
      .then((response) => {
        if (active) setState({ key, data: response.data, meta: response.meta, error: '' })
      })
      .catch((requestError) => {
        if (active) setState({ key, data: [], meta: null, error: requestError.message })
      })
    return () => {
      active = false
    }
  }, [key, retry])

  const current = state.key === key
  const reload = useCallback(() => setRetry((value) => value + 1), [])
  return {
    data: current ? state.data : [],
    meta: current ? state.meta : null,
    loading: !current,
    error: current ? state.error : '',
    reload,
  }
}
