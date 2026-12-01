import { Rpc } from "@opencode/plugin/rpc"

// Familien-Auflösung: der SERVER kennt parentID und Agent aller Sessions
// zuverlässig (die Desktop-Datenlayer-Liste ist dort [noch] nicht immer
// gefüllt). Die Desktop-GUI fragt hier nach, um eine Session mit ihren
// Subagents zu einer Familie zu verbinden — Voraussetzung dafür, dass die
// Pill während eines Subagent-Laufs dessen Werte zeigt.
export const Families = Rpc.define({
  id: "families",
  methods: {
    families: {
      input: { type: "object", additionalProperties: false },
      output: {
        type: "object",
        properties: {
          sessions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                parentID: { type: "string" },
                agent: { type: "string" },
                tokens: {
                  type: "object",
                  properties: {
                    in: { type: "number" },
                    out: { type: "number" },
                    reasoning: { type: "number" },
                  },
                  required: ["in", "out", "reasoning"],
                  additionalProperties: false,
                },
                created: { type: "number" },
                updated: { type: "number" },
                busy: { type: "number" },
              },
              required: ["id", "agent", "tokens"],
              additionalProperties: false,
            },
          },
        },
        required: ["sessions"],
        additionalProperties: false,
      },
    },
  },
  events: {},
})
