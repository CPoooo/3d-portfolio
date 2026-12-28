"use client"

import { Component, type ReactNode } from "react"

import { worldStore } from "../store"

/** If the code lens can't be downloaded or breaks, it goes away by itself and the island carries on. */
export class LensBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    worldStore.failLens()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
