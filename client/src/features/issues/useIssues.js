import { useCallback, useEffect, useRef, useState } from 'react'
import { issueApi } from './issueApi'

export function useIssues(params) {
  const key = JSON.stringify(params)
  const filterKey = JSON.stringify({ ...params, page: undefined })
  const [retry, setRetry] = useState(0)
  const recoveryCache = useRef(null)
  const [state, setState] = useState({
    key: '',
    retry: -1,
    filterKey: '',
    recoveredFromPage: null,
    data: [],
    meta: null,
    error: '',
  })

  useEffect(() => {
    if (recoveryCache.current?.key === key && recoveryCache.current.retry === retry) {
      recoveryCache.current = null
      return
    }
    let active = true
    const controller = new AbortController()
    const load = async () => {
      try {
        const params = JSON.parse(key)
        let response = await issueApi.list(params, { signal: controller.signal })
        let recoveredFromPage = null
        if (params.page > Math.max(response.meta.totalPages, 1)) {
          recoveredFromPage = params.page
          response = await issueApi.list(
            { ...params, page: Math.max(response.meta.totalPages, 1) },
            { signal: controller.signal },
          )
        }
        if (active) {
          const result = {
            key: JSON.stringify({ ...params, page: response.meta.page }),
            retry,
            filterKey,
            recoveredFromPage,
            data: response.data,
            meta: response.meta,
            error: '',
          }
          if (recoveredFromPage !== null) recoveryCache.current = { key: result.key, retry }
          setState(result)
        }
      } catch (requestError) {
        if (active && requestError.name !== 'AbortError') {
          recoveryCache.current = null
          setState({
            key,
            retry,
            filterKey,
            recoveredFromPage: null,
            data: [],
            meta: null,
            error: requestError.message,
          })
        }
      }
    }
    load()
    return () => {
      active = false
      controller.abort()
    }
  }, [filterKey, key, retry])

  const current =
    state.retry === retry &&
    (state.key === key ||
      (state.filterKey === filterKey && state.recoveredFromPage === params.page))
  const reload = useCallback(() => setRetry((value) => value + 1), [])
  return {
    data: current ? state.data : [],
    meta: current ? state.meta : null,
    loading: !current,
    error: current ? state.error : '',
    reload,
  }
}
