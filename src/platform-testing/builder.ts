// src/platform-testing/builder.ts: te-st-04's Builder<T> base (contract#11, adapted). defaults()
// returns a complete, valid request; subclasses add named with* mutators (over the protected
// set() helper) rather than one generic with(overrides), so a test reads "withName" / "withText"
// instead of a loosely-typed partial. build() returns a defensive copy so repeated calls, or a
// test mutating the result, never change the builder's own state.
export abstract class Builder<T> {
  protected abstract defaults(): T;

  private state: T | null = null;

  // Lazily materialises defaults() once, then returns the same mutable object so with* mutators
  // (set()) and build() all see the same in-progress request.
  protected get current(): T {
    if (this.state === null) {
      this.state = this.defaults();
    }
    return this.state;
  }

  protected set<K extends keyof T>(key: K, value: T[K]): this {
    this.current[key] = value;
    return this;
  }

  // Shallow copy: enough for today's flat request shapes; a subclass with nested objects must deep-copy.
  build(): T {
    return { ...this.current };
  }
}
