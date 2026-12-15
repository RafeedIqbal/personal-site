import { Component, type ReactNode } from "react";
import type { Part } from "@/lib/fluid/design";

type Props = { part: Part; children: ReactNode };
type State = { source: Part; failed: boolean };

// A widget that fails to mount must leave the prompt and all sibling
// interactions usable. Retry only that section on demand or on the next edit.
export default class SectionBoundary extends Component<Props, State> {
  state = { source: this.props.part, failed: false };
  static getDerivedStateFromProps({ part }: Props, state: State) {
    return state.source === part ? null : { source: part, failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const { title, id } = this.props.part;
    return (
      <section className="fd-section" data-id={id} id={"fd-" + id} aria-label={title}>
        <div className="fd-inner">
          <h2>{title}</h2>
          <p role="alert">This section couldn’t load. You can retry it or keep editing the page.</p>
          <button className="fd-secondary" onClick={() => this.setState({ failed: false })}>
            Retry section
          </button>
        </div>
      </section>
    );
  }
}
