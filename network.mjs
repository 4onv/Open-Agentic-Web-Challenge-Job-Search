export function documents(employer, peer) {
  const name = employer ? "recruiting" : "folio";
  const action = employer ? "read_questions" : "read_workspace";
  const description = employer
    ? "Return current application requirements for all openings."
    : "Check current roles, draft status, and reusable project answers.";
  const manifest = {
    brand: employer ? "Hiring desk" : "Folio",
    networks: [
      {
        name,
        front_man: name,
        hocon: "./" + name + ".network.json",
        description,
        sample_queries: [
          employer ? "What questions are required?" : "What jobs are open?",
        ],
      },
    ],
    llm_router: { base_url: "/router/v1", mock: true },
    allowed_peers: employer ? [] : [new URL(peer).origin],
    peer_policy: { mode: "closed" },
    actions: { version: 1, agentTools: [action] },
  };
  const network = {
    metadata: { description },
    llm_config: { model_name: "folio-local" },
    max_steps: 4,
    tools: [
      {
        name,
        function: {
          description,
          parameters: {
            type: "object",
            properties: { request: { type: "string" } },
            required: ["request"],
          },
        },
        instructions:
          description +
          " Consult the read tool before answering. Never request private profile text. Do not claim a submission was made. The applicant must approve submissions on the review screen.",
        tools: [
          "website_" + action,
          ...(employer ? [] : [peer + "/recruiting"]),
        ],
      },
      { name: "website_" + action, toolbox: "website_" + action },
    ],
  };
  return { manifest, network, name };
}

// A small local chat-completions endpoint. Browser tools supply live facts.
export function respond({ messages, tools, model }) {
  const text = messages.findLast((m) => m.role === "user")?.content || "";
  const last = messages.at(-1);
  const name = tools?.[0]?.function?.name;
  let message = {
    role: "assistant",
    content: "Ask about open roles, your résumé, or saved answers.",
  };
  if (last.role === "tool") {
    const state = JSON.parse(last.content);
    if (state.questions) message.content = JSON.stringify(state.questions);
    else if (/draft|what.*(need|missing|left)|incomplete/i.test(text)) {
      const drafts = state.roles.filter((j) => j.status === "Drafts");
      message.content = drafts.length
        ? drafts
            .map(
              (j) =>
                j.company +
                " — " +
                (j.missing?.length
                  ? "Check " + j.missing.join(", ")
                  : "All fields filled. Review your answers before submitting."),
            )
            .join("\n")
        : "No drafts yet. Choose a role and allow Folio to request its questions.";
    } else if (/save|answer|reuse|project/i.test(text))
      message.content = state.saved
        ? "Your project answer is saved. Start another application to review and reuse it. You can edit or delete the original in Answer bank."
        : "Your answer bank is empty. Add a contribution to a draft and choose to save it. You can reuse it for the same project next time.";
    else if (/resume|résumé|profile/i.test(text))
      message.content =
        "Open My profile to change your contact details, import a résumé and set the project you want to use. Each draft shows the fields the employer requested.";
    else if (/submit|send|share|privacy/i.test(text))
      message.content =
        "Only the fields on your review screen go to the demo inbox when you confirm. Your résumé and private notes stay here.";
    else {
      const open = /open|available/i.test(text);
      const matches = state.roles.filter(
        (j) =>
          (!open || j.status === "Open roles") &&
          (!/remote/i.test(text) || j.mode === "Remote") &&
          (!/hybrid/i.test(text) || j.mode === "Hybrid") &&
          (!/forma|sundial|grove|harbor/i.test(text) ||
            text.toLowerCase().includes(j.company.toLowerCase())),
      );
      message.content = matches.length
        ? matches
            .map(
              (j) =>
                j.title +
                " at " +
                j.company +
                " — " +
                j.mode +
                " · " +
                j.location +
                " · " +
                j.status,
            )
            .join("\n") + "\n\nChoose a role to see the details."
        : "No roles match that request. Check your drafts and submitted applications, or try a different work arrangement.";
    }
  } else if (name) {
    message = {
      role: "assistant",
      content: null,
      tool_calls: [
        { id: "call_1", type: "function", function: { name, arguments: "{}" } },
      ],
    };
  }
  return {
    id: "local-turn",
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message,
        finish_reason: message.tool_calls ? "tool_calls" : "stop",
      },
    ],
  };
}
