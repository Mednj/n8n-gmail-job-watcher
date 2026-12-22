// Invented applications and emails, used by the tests and the README screenshots.
const app = (n, title, company, location, applied_on, status = "applied") =>
  ({ job_key: `demo:${n}`, title, company, location, applied_on, status, version: 1 });

export const applications = () => [
  app(1, "Stage - Ingénieur DevOps Kubernetes H/F", "Nordane Systems", "Lyon - 69", "2026-12-01"),
  app(2, "Data Engineer Intern", "Brumelle", "Paris", "2026-12-02"),
  app(3, "Stage Développeur Java Spring", "Groupe Corvane", "Nantes - 44", "2026-12-03"),
  app(4, "Stage Développeur Java Spring", "Corvane", "Nantes", "2026-12-04"),
  app(5, "Stage - Ingénieur Cloud AWS", "Halvek", "Lille", "2026-12-01"),
  app(6, "Stage - Ingénieur Cloud Azure", "Halvek", "Toulouse", "2026-12-05"),
  app(7, "Platform Engineer Internship", "Ostrelle", "Paris", "2026-12-06"),
  app(8, "Stage Data Analyst BI", "Perlune Énergie", "Bordeaux - 33", "2026-11-28", "rejected"),
  app(9, "SRE Intern", "Tarvos", "Grenoble", "2026-12-19"),
  app(10, "Stage Ingénieur Fiabilité et Observabilité", "Mirandol", "Rennes - 35", "2026-12-02"),
];

// "answer" is what Claude is expected to say; the test stands in for Claude with it.
const mail = (from, subject, textPlain, answer, date = "2026-12-18T09:00:00Z", textHtml = "") =>
  ({ from, subject, textPlain, textHtml, date, answer });
const said = (outcome, companies = [], job_title = "") => ({ outcome, companies, job_title });

export const emails = [
  mail("Nordane RH <no-reply@nordane.example>", "Votre candidature chez Nordane Systems",
    "Bonjour, nous sommes au regret de ne pas donner suite à votre candidature au poste de Stage - Ingénieur DevOps Kubernetes.",
    said("rejected", ["Nordane Systems"], "Stage - Ingénieur DevOps Kubernetes")),
  mail("Corvane <recrutement@corvane.example>", "Suite à votre candidature",
    "Votre candidature au poste de Stage Développeur Java Spring à Nantes n'a pas été retenue.",
    said("rejected", ["Corvane"], "Stage Développeur Java Spring")),
  mail("Halvek <jobs@halvek.example>", "Your application",
    "Thank you for applying at Halvek. Unfortunately we will not move forward with your application.",
    said("rejected", ["Halvek"])),
  mail("Ostrelle Talent <talent@ostrelle.example>", "Interview for Platform Engineer Internship",
    "", said("interview", ["Ostrelle"], "Platform Engineer Internship"), "2026-12-18T10:00:00Z",
    "<style>p{}</style><p>We would like to schedule an <b>interview</b> about the Platform Engineer Internship.</p>"),
  mail("Brumelle <rh@brumelle.example>", "Nous avons bien reçu votre candidature",
    "Merci pour votre candidature. Sans réponse de notre part sous 4 semaines, considérez que votre candidature n'est pas retenue.",
    said("received", ["Brumelle"], "Data Engineer Intern")),
  mail("Perlune <rh@perlune.example>", "Votre candidature Stage Data Analyst BI",
    "Votre candidature au poste de Stage Data Analyst BI n'a pas été retenue.",
    said("rejected", ["Perlune Énergie"], "Stage Data Analyst BI")),
  mail("Inconnue SA <rh@inconnue.example>", "Votre candidature", "Votre candidature au poste de Comptable n'est pas retenue.",
    said("rejected", ["Inconnue"], "Comptable")),
  mail("Shop <news@shop.example>", "-50% ce soir", "Des promotions sur tout le magasin jusqu'à minuit, profitez-en vite.", said("other")),
  mail("LinkedIn <jobalerts-noreply@linkedin.com>", "10 new internships", "New internship offers match your alert, have a look today.", said("other")),
];
