export const jobs = [
  {
    id: "forma",
    company: "Forma",
    title: "Product Design Intern",
    location: "Toronto, ON",
    mode: "Hybrid",
    term: "Summer 2027",
    length: "4 months",
    description:
      "Design accessible tools for student teams. Work with a product designer to prototype and test new ways to navigate campus.",
    question: "What did you personally contribute to this project?",
    limit: 400,
  },
  {
    id: "sundial",
    company: "Sundial",
    title: "Frontend Developer Intern",
    location: "Waterloo, ON",
    mode: "Remote",
    term: "Summer 2027",
    length: "4 months",
    description:
      "Build responsive interfaces for community maps. Work with engineers to make our web tools easier to use on mobile.",
    question: "Describe one feature you owned on this project.",
    limit: 120,
  },
  {
    id: "grove",
    company: "Grove",
    title: "Data Analyst Intern",
    location: "Ottawa, ON",
    mode: "Hybrid",
    term: "Fall 2027",
    length: "4 months",
    description:
      "Study how students use campus services. Turn survey results into maps and clear recommendations for student groups.",
    question:
      "What part of this project was yours, and how did you check your results?",
    limit: 300,
  },
  {
    id: "harbor",
    company: "Harbor",
    title: "Mobile Developer Intern",
    location: "Vancouver, BC",
    mode: "On-site",
    term: "Fall 2027",
    length: "8 months",
    description:
      "Build accessible trip planning tools. Work alongside engineers and transit riders to test navigation on small screens.",
    question: "Which feature did you personally build or test?",
    limit: 225,
  },
];
export function formFor(job, portfolioRequired) {
  return {
    id: job.id,
    version: portfolioRequired ? "portfolio-v1" : "base-v1",
    fields: [
      { key: "name", label: "Full name", limit: 80 },
      { key: "email", label: "Email address", limit: 150 },
      { key: "project", label: "Project name", limit: 100 },
      { key: "contribution", label: job.question, limit: job.limit },
      ...(portfolioRequired
        ? [{ key: "portfolio", label: "Portfolio link", limit: 300 }]
        : []),
    ],
  };
}
export function validate(form, body) {
  if (!body || body.version !== form.version)
    return "Requirements changed. Refresh the questions before submitting.";
  if (
    !body.answers ||
    typeof body.answers !== "object" ||
    Object.keys(body.answers).length !== form.fields.length
  )
    return "Check the application fields.";
  for (const { key, label, limit } of form.fields) {
    const value = body.answers[key];
    if (typeof value !== "string" || !value.trim() || value.length > limit)
      return "Check your answer for " + label;
    if (key === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
      return "Check the email address.";
    if (
      key === "portfolio" &&
      (!URL.canParse(value) || !/^https?:\/\//i.test(value))
    )
      return "Use a full web address for your portfolio.";
  }
  return null;
}
