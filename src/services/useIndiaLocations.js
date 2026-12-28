import { useEffect, useMemo, useState } from 'react'

const indianStates = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry']

export function useIndiaLocations(data, state, district) {
  const [indiaStates, setIndiaStates] = useState([])
  const [indiaDistricts, setIndiaDistricts] = useState([])
  const [indiaCities, setIndiaCities] = useState([])
  const records = useMemo(() => [...data.projects, ...data.devices], [data.projects, data.devices])
  const states = indiaStates.length ? indiaStates : indianStates.map(name => ({ name, code: '' }))
  const selectedState = states.find(row => row.name === state)
  const selectedDistrict = indiaDistricts.find(row => row.name === district)
  const localDistricts = [...new Set(records.filter(row => row.state === state).map(row => row.district).filter(Boolean))]
  const districts = indiaDistricts.length ? indiaDistricts.map(row => row.name) : localDistricts
  const localCities = [...new Set(records.filter(row => row.state === state && row.district === district)
    .map(row => row.city).filter(Boolean))]
  const cities = indiaCities.length ? indiaCities.map(row => row.name) : localCities
  useEffect(() => {
    const controller = new AbortController()
    fetch('https://lgd-json-api.vercel.app/api/states?limit=100', { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Location data unavailable'); return response.json() })
      .then(payload => setIndiaStates((payload.data || []).map(row => ({
        name: row.name, code: String(row.code ?? row.stateCode ?? row.state_code ?? row.id),
      })).filter(row => row.name && row.code !== 'undefined').sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    setIndiaDistricts([])
    setIndiaCities([])
    if (!selectedState?.code) return
    const controller = new AbortController()
    fetch('https://lgd-json-api.vercel.app/api/districts?stateCode=' + encodeURIComponent(selectedState.code) + '&limit=100',
      { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('District data unavailable'); return response.json() })
      .then(payload => setIndiaDistricts((payload.data || []).map(row => ({
        name: row.name, code: String(row.code ?? row.districtCode ?? row.district_code ?? row.id),
      })).filter(row => row.name && row.code !== 'undefined').sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => {})
    return () => controller.abort()
  }, [selectedState?.code])

  useEffect(() => {
    setIndiaCities([])
    if (!selectedState?.code || !selectedDistrict?.code) return
    const controller = new AbortController()
    async function loadCities() {
      const rows = []
      for (let page = 1; page <= 80; page++) {
        const response = await fetch('https://lgd-json-api.vercel.app/api/cities?stateCode=' +
          encodeURIComponent(selectedState.code) + '&limit=100&page=' + page, { signal: controller.signal })
        if (!response.ok) throw new Error('City data unavailable')
        const payload = await response.json()
        const items = payload.data || []
        rows.push(...items)
        if (items.length < 100) break
      }
      const matchesDistrict = rows.filter(row => String(row.districtCode ?? row.district_code ?? row.parentDistrictCode ?? '') === selectedDistrict.code ||
        row.district === selectedDistrict.name)
      setIndiaCities(matchesDistrict.map(row => ({ name: row.name ?? row.city ?? row.ulbName,
        code: String(row.code ?? row.id ?? row.name ?? row.city ?? row.ulbName) }))
        .filter(row => row.name).sort((a, b) => a.name.localeCompare(b.name)))
    }
    loadCities().catch(() => {})
    return () => controller.abort()
  }, [selectedState?.code, selectedDistrict?.code, selectedDistrict?.name])

  return { states: states.map(row => row.name), districts, cities }
}
