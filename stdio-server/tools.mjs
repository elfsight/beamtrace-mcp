const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};

const NO_WEBSITE =
  " When no website is set up for the account, returns setup guidance pointing to https://beamtrace.com/setup and an empty structured payload (null period/metrics or empty lists) — follow server instructions; do not invent dates or scores.";

const WEBSITE_SCOPED =
  " Reads one website: pass websiteId from list_websites, or omit it for the default website." +
  NO_WEBSITE;

const periodProperties = {
  from: { type: "string", description: "Inclusive start date (YYYY-MM-DD)." },
  to: { type: "string", description: "Inclusive end date (YYYY-MM-DD)." }
};

const currentPeriod = {
  description: "Current metrics window (UTC calendar dates).",
  anyOf: [
    { type: "null" },
    {
      type: "object",
      additionalProperties: false,
      required: ["from", "to"],
      properties: periodProperties
    }
  ]
};

const previousPeriod = {
  description: "Previous metrics window, or null when deltas are unavailable.",
  anyOf: [
    { type: "null" },
    {
      type: "object",
      additionalProperties: false,
      required: ["from", "to"],
      properties: periodProperties
    }
  ]
};

const visibilityMetricProperties = {
  visibilityScore: {
    type: ["number", "null"],
    description:
      "Visibility score (0–100). Null when no score exists for this brand in the period (typically not mentioned, or no executions yet). Distinct from 0 (measured zero visibility). The product UI may display null score as 0."
  },
  visibilityRank: {
    type: ["integer", "null"],
    description:
      "1-based visibility rank. Lower is better. Null when this brand has no rank in the period (typically not mentioned)."
  },
  visibilityScoreDelta: {
    type: ["number", "null"],
    description:
      "Change in visibility score vs previousPeriod (percentage points; current − previous). Null when current or previous score is unavailable."
  },
  visibilityRankDelta: {
    type: ["integer", "null"],
    description:
      "Change in visibility rank vs previousPeriod (current − previous). Negative means improvement. Null when current or previous rank is unavailable."
  },
  shareOfVoice: {
    type: ["number", "null"],
    description:
      "Share of voice (0–100). Null when no share-of-voice exists for this brand in the period (typically not mentioned, or no executions yet). Distinct from 0. The product UI may display null share of voice as 0%."
  },
  shareOfVoiceDelta: {
    type: ["number", "null"],
    description:
      "Change in share of voice vs previousPeriod (percentage points; current − previous). Null when current or previous share of voice is unavailable."
  }
};

const rankedBrand = {
  type: "object",
  additionalProperties: false,
  required: ["businessName", "url", "visibilityRank", "isYou"],
  properties: {
    businessName: {
      type: ["string", "null"],
      description: "Brand display name when known."
    },
    url: {
      type: ["string", "null"],
      description: "Hostname only (no scheme)."
    },
    visibilityRank: {
      type: ["integer", "null"],
      description:
        "1-based visibility rank. Lower is better. Topic/prompt competitor rows are ranked 1–10 and typically non-null; null means no rank in the period."
    },
    isYou: {
      type: "boolean",
      description: "True when this entry is the owned website."
    }
  }
};

const emptyInput = {
  type: "object",
  properties: {},
  additionalProperties: false
};

const websiteInput = {
  type: "object",
  properties: {
    websiteId: {
      type: "string",
      minLength: 1,
      description:
        "Website id from list_websites. Omit to use the default website (the account's first website). Pass it whenever the account has more than one website."
    }
  },
  additionalProperties: false
};

export const TOOLS = [
  {
    name: "list_websites",
    title: "List websites",
    description:
      "List the websites in the account (id, hostname, brand name), oldest first. Call this first when the user names a website or the account may have more than one, then pass the matching websiteId to the other tools. isDefault marks the website the other tools use when websiteId is omitted." +
      NO_WEBSITE,
    inputSchema: emptyInput,
    outputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["websites"],
      properties: {
        websites: {
          type: "array",
          description: "Websites in the account, oldest first.",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["websiteId", "url", "businessName", "isDefault"],
            properties: {
              websiteId: {
                type: "string",
                description:
                  "Website id. Pass it as websiteId to other tools to read that website."
              },
              url: {
                type: ["string", "null"],
                description:
                  "Hostname only (no scheme). Null while the website is still being set up."
              },
              businessName: {
                type: ["string", "null"],
                description: "Brand display name. Null while the website is still being set up."
              },
              isDefault: {
                type: "boolean",
                description: "True for the website other tools use when websiteId is omitted."
              }
            }
          }
        }
      }
    },
    annotations: READ_ONLY
  },
  {
    name: "get_visibility",
    title: "Get AI visibility score",
    description:
      "Get overall AI visibility for a website: visibility score (0–100), delta vs previousPeriod, and a short insight. Use this for a high-level snapshot before drilling into topics, prompts, or competitors." +
      WEBSITE_SCOPED,
    inputSchema: websiteInput,
    outputSchema: {
      type: "object",
      additionalProperties: false,
      required: [
        "period",
        "previousPeriod",
        "visibilityScore",
        "visibilityScoreDelta",
        "insight"
      ],
      properties: {
        period: currentPeriod,
        previousPeriod,
        visibilityScore: {
          type: ["number", "null"],
          description:
            "Current visibility score (0–100). Null when overall visibility is unavailable (no completed visibility run, or no executions in the period). Distinct from 0 (measured zero visibility)."
        },
        visibilityScoreDelta: {
          type: ["number", "null"],
          description:
            "Change in visibility score vs previousPeriod (percentage points; current − previous). Null when current or previous score is unavailable."
        },
        insight: {
          type: ["string", "null"],
          description:
            "Short visibility insight for the current period. May include relative markdown links to the Beamtrace UI (e.g. /app/...). Paraphrase for humans; do not invent absolute https:// hosts; omit raw links unless asked."
        }
      }
    },
    annotations: READ_ONLY
  },
  {
    name: "list_topics",
    title: "List topics",
    description:
      "List topic rollups for a website with visibility score, share of voice, ranks, deltas, and per-topic competitors (ranks 1–10). List order is not importance order — sort yourself when ranking opportunities. promptCount is the topic's prompt total and may exceed how many rows list_prompts returns for that topic. Use `list_prompts` when you need per-prompt detail or coverage-gap counts." +
      WEBSITE_SCOPED,
    inputSchema: websiteInput,
    outputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["period", "previousPeriod", "topics"],
      properties: {
        period: currentPeriod,
        previousPeriod,
        topics: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: [
              "topicId",
              "name",
              "promptCount",
              "visibilityScore",
              "visibilityRank",
              "visibilityScoreDelta",
              "visibilityRankDelta",
              "shareOfVoice",
              "shareOfVoiceDelta",
              "competitors"
            ],
            properties: {
              topicId: {
                type: "string",
                description:
                  "Topic id. Match list_prompts[].topicId to this id to resolve the topic name."
              },
              name: {
                type: "string",
                description: "Topic display name. Use this exact name when labeling prompts."
              },
              promptCount: {
                type: "integer",
                description:
                  "Prompt total for this topic. May be higher than how many rows list_prompts returns for the same topic — for coverage counts use list_prompts array length."
              },
              ...visibilityMetricProperties,
              competitors: {
                type: "array",
                description:
                  "Websites with visibility rank 1–10 for this topic (empty when none are available).",
                items: rankedBrand
              }
            }
          }
        }
      }
    },
    annotations: READ_ONLY
  },
  {
    name: "list_prompts",
    title: "List prompts",
    description:
      "List tracked prompts for a website with visibility metrics, parent topicId, mentioned flag, and per-prompt competitors (ranks 1–10). Prefer after list_topics when you need specific query-level detail. Rows with mentioned false are coverage gaps. When naming a prompt's topic, match topicId to list_topics and use that topic's name exactly. Counts of gaps vs total must use the returned prompts array length (not list_topics[].promptCount)." +
      WEBSITE_SCOPED,
    inputSchema: websiteInput,
    outputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["period", "previousPeriod", "prompts"],
      properties: {
        period: currentPeriod,
        previousPeriod,
        prompts: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: [
              "promptId",
              "prompt",
              "topicId",
              "visibilityScore",
              "visibilityRank",
              "visibilityScoreDelta",
              "visibilityRankDelta",
              "shareOfVoice",
              "shareOfVoiceDelta",
              "mentioned",
              "competitors"
            ],
            properties: {
              promptId: { type: "string", description: "Prompt id." },
              prompt: {
                type: "string",
                description: "Prompt text as tracked in the product."
              },
              topicId: {
                type: "string",
                description:
                  "Parent topic id. Resolve the topic name by matching this id to list_topics[].topicId — never guess the topic name."
              },
              ...visibilityMetricProperties,
              mentioned: {
                type: "boolean",
                description:
                  "True when the owned website was mentioned for this prompt in the current period (has executions and a visibility rank). False means a coverage gap. In human text say 'not mentioned' — never write 'mentioned: false'."
              },
              competitors: {
                type: "array",
                description:
                  "Websites with visibility rank 1–10 for this prompt (empty when none are available).",
                items: rankedBrand
              }
            }
          }
        }
      }
    },
    annotations: READ_ONLY
  },
  {
    name: "list_competitors",
    title: "List competitor leaderboard",
    description:
      "List the visibility leaderboard for a website with share-of-voice metrics. Returns up to 8 rows including the owned website for comparison. If the owned website sits outside that window, it and the brand just ahead are appended — so list order is not always strict score order. Prefer visibilityRank (then share of voice) when comparing. Highlight `isKeyCompetitor` rivals when comparing." +
      WEBSITE_SCOPED,
    inputSchema: websiteInput,
    outputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["period", "previousPeriod", "competitors"],
      properties: {
        period: currentPeriod,
        previousPeriod,
        competitors: {
          type: "array",
          description:
            "Visibility leaderboard rows with share-of-voice metrics. Primarily ordered by visibility score descending within a cropped top window; if the owned website sits outside that window, it (and the brand just ahead) are appended. Equal scores can still have different ranks — prefer visibilityRank, then share of voice, when comparing.",
          items: {
            type: "object",
            additionalProperties: false,
            required: [
              "businessName",
              "url",
              "visibilityScore",
              "visibilityRank",
              "visibilityScoreDelta",
              "visibilityRankDelta",
              "shareOfVoice",
              "shareOfVoiceDelta",
              "mentionCount",
              "mentionCountDelta",
              "isYou",
              "isKeyCompetitor"
            ],
            properties: {
              businessName: { type: "string", description: "Brand display name." },
              url: { type: "string", description: "Hostname only (no scheme)." },
              ...visibilityMetricProperties,
              mentionCount: {
                type: ["integer", "null"],
                description: "Current number of mentions."
              },
              mentionCountDelta: {
                type: ["integer", "null"],
                description: "Change in mention count vs previousPeriod (current − previous)."
              },
              isYou: { type: "boolean", description: "True for the owned website." },
              isKeyCompetitor: {
                type: "boolean",
                description:
                  "True when this rival is pinned as a key competitor in the product (highlight these when comparing)."
              }
            }
          }
        }
      }
    },
    annotations: READ_ONLY
  },
  {
    name: "list_improvements",
    title: "List content improvements",
    description:
      "List content improvements for a website, already ordered by product priority. Includes open and completed items (status: todo, help_requested, review, done) with impact and effort. Prefer open items unless the user asks for completed work. An empty list means no improvements are available yet (or metrics/actions are still being collected). When the user asks what to improve, lead with these product recommendations before any extra strategy. When writing for humans, spell out enum labels (e.g. very_high → 'very high', help_requested → 'help requested')." +
      WEBSITE_SCOPED,
    inputSchema: websiteInput,
    outputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["improvements"],
      properties: {
        improvements: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: [
              "id",
              "title",
              "description",
              "impact",
              "effort",
              "impactDescription",
              "status"
            ],
            properties: {
              id: { type: "string", description: "Improvement id." },
              title: { type: "string", description: "Short improvement title." },
              description: { type: "string", description: "What to change and why." },
              impact: {
                type: "string",
                enum: ["low", "medium", "high", "very_high", "critical"],
                description:
                  "Expected impact if completed. Machine tokens: low | medium | high | very_high | critical. In human text say 'low', 'medium', 'high', 'very high', 'critical'."
              },
              effort: {
                type: "string",
                enum: ["low", "medium"],
                description: "Estimated effort to complete."
              },
              impactDescription: {
                type: ["string", "null"],
                description: "Optional short explanation of expected impact."
              },
              status: {
                type: "string",
                enum: ["todo", "done", "help_requested", "review"],
                description:
                  "Workflow status. Machine tokens: todo | done | help_requested | review. help_requested means the user asked Beamtrace for help on this improvement. review means the expert finished and the client should accept or request changes. In human text say 'to do', 'done', 'help requested', or 'in review'."
              }
            }
          }
        }
      }
    },
    annotations: READ_ONLY
  }
];
