// The people of a hosted Alpha, each with a space of their own (docs/rules.md, A9), as the one who runs it
// sees them: never anything that is in a space. They open one to see that (rules A10).
export interface SpacesView {
  people: {
    name: string // the space's own, as the machine knows it
    person: string
    email: string
    you: boolean // whoever is asking, who runs this Alpha
    addedAt: string
    lastIn: string | null // when they were last in, to the hour; none: not yet
  }[]
}

// A visit under way, for the one whose visit it is.
export interface VisitView {
  person: string // whose space it is
  fixing: boolean // making changes, under their own name; not: only looking
}
