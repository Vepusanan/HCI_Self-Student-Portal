import { Icon } from '../components/Icon';
import { Card, PageHeader } from '../components/ui';
import { FAQ, GLOSSARY } from '../data/glossary';

export default function Help() {
  return (
    <div className="page">
      <PageHeader title="Help & Glossary" description="Plain-language answers and contacts" />

      <ul className="help-contacts" aria-label="Contact options">
        <li>
          <a className="help-contact" href="tel:+94112345678">
            <Icon name="phone" size={22} />
            <span>
              <strong>Call Student Services</strong>
              <span className="muted-sm block">011 234 5678 · Mon–Fri 9–4</span>
            </span>
          </a>
        </li>
        <li>
          <a className="help-contact" href="mailto:studentservices@usj.ac.lk">
            <Icon name="mail" size={22} />
            <span>
              <strong>Email</strong>
              <span className="muted-sm block">studentservices@usj.ac.lk</span>
            </span>
          </a>
        </li>
        <li>
          <a className="help-contact" href="#/requests">
            <Icon name="file" size={22} />
            <span>
              <strong>Submit a request</strong>
              <span className="muted-sm block">Get a reference number and track it</span>
            </span>
          </a>
        </li>
      </ul>

      <div className="dash-grid">
        <Card title="Common questions" icon="info" className="span-2">
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q} className="faq-item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </Card>
        <Card title="Glossary" icon="book">
          <dl className="glossary">
            {Object.values(GLOSSARY).map((g) => (
              <div key={g.term}>
                <dt>{g.term}</dt>
                <dd>{g.short}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
