import { Fragment } from 'react';
import { FaYoutube } from 'react-icons/fa';
import { HiDocumentDownload, HiExternalLink, HiChevronDown } from 'react-icons/hi';
import fs from 'fs';
import path from 'path';
import talksData from '@/data/talks.json';
// Extra links for engagement items (e.g. interactive tools). Kept here, outside
// public/engagement, so that running the notes sync does not remove them.
import engagementLinks from '@/data/engagement_links.json';

interface OutreachItem {
  id: string;
  title: string;
  date: string;
  rawDate: Date;
  paragraphs: string[];
  pdfUrl: string;
}

interface DayMonthYear {
  d: number;
  m: number;
  y: number;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// A description longer than this (in characters) shows only its first
// sentence, with the rest behind a "Read the full abstract" toggle, so that
// every row in the list stays about the same height.
const LONG_DESCRIPTION = 300;

// Turns the DD/MM/YYYY dates of an engagement .txt file into words, e.g.
// "14/12/2026 to 18/12/2026" -> "14–18 December 2026",
// "04/06/2026, 05/06/2026"   -> "4–5 June 2026".
function formatDate(raw: string): string {
  const dates: DayMonthYear[] = [...raw.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)].map((m) => ({
    d: parseInt(m[1], 10),
    m: parseInt(m[2], 10),
    y: parseInt(m[3], 10),
  }));
  if (dates.length === 0 || dates.some((x) => x.m < 1 || x.m > 12)) return raw;

  const full = (x: DayMonthYear) => `${x.d} ${MONTHS[x.m - 1]} ${x.y}`;
  if (dates.length === 1) return full(dates[0]);

  if (dates.length === 2) {
    const [a, b] = dates;
    const sameMonth = a.y === b.y && a.m === b.m;
    // "to" or a dash means a range; so do two consecutive days.
    const isRange = /\bto\b|[-–—]/.test(raw) || (sameMonth && b.d === a.d + 1);
    if (sameMonth) {
      return isRange
        ? `${a.d}–${b.d} ${MONTHS[a.m - 1]} ${a.y}`
        : `${a.d} and ${b.d} ${MONTHS[a.m - 1]} ${a.y}`;
    }
    const sep = isRange ? ' – ' : ' and ';
    if (a.y === b.y) return `${a.d} ${MONTHS[a.m - 1]}${sep}${full(b)}`;
    return `${full(a)}${sep}${full(b)}`;
  }

  return dates.map(full).join(', ');
}

// Splits a long description into its first sentence (always shown) and the
// remaining text (shown when the reader opens the toggle).
function splitDescription(paragraphs: string[]): { lead: string[]; rest: string[] } {
  if (paragraphs.join(' ').length <= LONG_DESCRIPTION) return { lead: paragraphs, rest: [] };
  const [first, ...others] = paragraphs;
  const m = first.match(/^(.+?[.!?])\s+(?=[A-Z])/);
  if (!m) return { lead: [first], rest: others };
  return { lead: [m[1]], rest: [first.slice(m[0].length), ...others] };
}

const primaryButton =
  'flex items-center gap-1.5 px-4 py-2 bg-[#8c1515] text-white rounded-xl text-sm font-bold hover:bg-[#8c1515]/90 shadow-sm transition-all whitespace-nowrap';
const secondaryButton =
  'flex items-center gap-1.5 px-4 py-2 bg-[#8c1515]/10 text-[#8c1515] rounded-xl text-sm font-bold hover:bg-[#8c1515] hover:text-white transition-all whitespace-nowrap';
const rowClass =
  'p-6 hover:bg-[#8c1515]/5 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4';
// The icon is left out on phones to give the text more room.
const iconClass = 'hidden sm:block p-3 bg-[#8c1515]/10 rounded-lg text-[#8c1515] flex-shrink-0';
// "Download PDF" sits at the top right of every row; extra links go under it.
const buttonColumn =
  'flex flex-wrap sm:flex-col items-center sm:items-end justify-end gap-3 self-end sm:self-start sm:flex-shrink-0';

export default function Talks() {
  const talks = talksData;

  const outreachDir = path.join(process.cwd(), 'public', 'engagement');
  const outreachItems: OutreachItem[] = [];

  try {
    if (fs.existsSync(outreachDir)) {
      const folders = fs.readdirSync(outreachDir);
      for (const folder of folders) {
        const folderPath = path.join(outreachDir, folder);
        if (fs.statSync(folderPath).isDirectory()) {
          const txtFile = path.join(folderPath, `${folder}.txt`);
          const pdfFile = `${folder}.pdf`;
          if (fs.existsSync(txtFile)) {
            const txtContent = fs.readFileSync(txtFile, 'utf-8');
            let title = folder.replace(/_/g, ' ');
            let date = '';
            // The description may run over several lines; a blank line
            // starts a new paragraph.
            const descriptionLines: string[] = [];
            let inDescription = false;

            for (const line of txtContent.split(/\r?\n/)) {
              const field = line.match(/^(Title|Date|Description):(.*)$/);
              if (field) {
                const value = field[2].trim();
                inDescription = field[1] === 'Description';
                if (field[1] === 'Title' && value) title = value;
                if (field[1] === 'Date') date = value;
                if (inDescription && value) descriptionLines.push(value);
              } else if (inDescription) {
                descriptionLines.push(line.trim());
              }
            }

            const paragraphs = descriptionLines
              .join('\n')
              .split(/\n\s*\n/)
              .map((p) => p.split('\n').map((s) => s.trim()).filter(Boolean).join(' '))
              .filter(Boolean);

            // Parse date for sorting (format DD/MM/YYYY)
            let rawDate = new Date(0);
            if (date) {
              const match = date.match(/(\d{2})\/(\d{2})\/(\d{4})/);
              if (match) {
                rawDate = new Date(parseInt(match[3], 10), parseInt(match[2], 10) - 1, parseInt(match[1], 10));
              }
            }

            outreachItems.push({
              id: folder,
              title,
              date,
              rawDate,
              paragraphs,
              pdfUrl: `/engagement/${folder}/${pdfFile}`
            });
          }
        }
      }
    }
  } catch (err) {
    console.error("Error reading engagement directory:", err);
  }

  outreachItems.sort((a, b) => b.rawDate.getTime() - a.rawDate.getTime());

  // Group the items by year, newest first.
  const yearGroups: { year: string; items: OutreachItem[] }[] = [];
  for (const item of outreachItems) {
    const year = item.rawDate.getTime() === 0 ? 'Undated' : String(item.rawDate.getFullYear());
    const last = yearGroups[yearGroups.length - 1];
    if (last && last.year === year) last.items.push(item);
    else yearGroups.push({ year, items: [item] });
  }

  return (
    <div className="space-y-16">
      <h1 className="section-title">Public Engagement & Outreach</h1>

      {/* Section 1: Articles & Expository Notes */}
      {outreachItems.length > 0 && (
        <section>
          <h2 className="text-3xl font-bold text-stone-800 mb-8 border-b border-stone-200 pb-2">
            Articles & Expository Notes
          </h2>
          <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm divide-y divide-stone-200">
            {yearGroups.map((group) => (
              <Fragment key={group.year}>
                <h3 className="px-6 py-3 bg-stone-50 text-lg font-bold text-[#8c1515]">{group.year}</h3>
                {group.items.map((item) => {
                  const links = engagementLinks.filter((link) => link.engagement === item.id);
                  const { lead, rest } = splitDescription(item.paragraphs);
                  return (
                    <div key={item.id} className={rowClass}>
                      <div className="flex items-start gap-4 min-w-0 flex-1">
                        <div className={iconClass}>
                          <HiDocumentDownload className="text-2xl" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xl font-bold text-stone-800 leading-snug">{item.title}</h4>
                          {item.date && <p className="text-stone-500 text-sm mt-1">{formatDate(item.date)}</p>}
                          {item.paragraphs.length > 0 && (
                            <div className="mt-2 flex flex-col-reverse">
                              {/* The toggle comes first in the page source so that the
                                  first sentence can hide itself while it is open. */}
                              {rest.length > 0 && (
                                <details className="peer group">
                                  <summary className="mt-1 inline-flex items-center gap-1 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-sm font-semibold text-[#8c1515] hover:underline">
                                    <span className="group-open:hidden">Read the full abstract</span>
                                    <span className="hidden group-open:inline">Hide the full abstract</span>
                                    <HiChevronDown className="transition-transform group-open:rotate-180" />
                                  </summary>
                                  <div className="mt-2 space-y-2 text-stone-600 text-sm leading-relaxed">
                                    {item.paragraphs.map((p, i) => (
                                      <p key={i}>{p}</p>
                                    ))}
                                  </div>
                                </details>
                              )}
                              <div className="space-y-2 text-stone-600 text-sm leading-relaxed peer-open:hidden">
                                {lead.map((p, i) => (
                                  <p key={i}>{p}</p>
                                ))}
                              </div>
                            </div>
                          )}
                          {links.filter((link) => link.credit).map((link) => (
                            <p key={link.url} className="text-xs text-stone-500 mt-2">{link.credit}</p>
                          ))}
                        </div>
                      </div>

                      <div className={buttonColumn}>
                        <a href={item.pdfUrl} download className={secondaryButton}>
                          <HiDocumentDownload className="text-lg" />
                          <span>Download PDF</span>
                        </a>
                        {links.map((link) => (
                          <a
                            key={link.url}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={primaryButton}
                          >
                            <HiExternalLink className="text-lg" />
                            <span>{link.label}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </Fragment>
            ))}
          </div>
        </section>
      )}

      {/* Section 2: Talks & Lectures */}
      <section>
        <h2 className="text-3xl font-bold text-stone-800 mb-8 border-b border-stone-200 pb-2">
          Recorded Talks & Public Lectures
        </h2>
        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm divide-y divide-stone-200">
          {talks?.map((talk) => (
            <div key={talk.id} className={rowClass}>
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <div className={iconClass}>
                  <FaYoutube className="text-2xl" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl font-bold text-stone-800 leading-snug">{talk.title}</h3>
                  <p className="text-stone-500 text-sm mt-1">
                    {[talk.date, talk.location].filter(Boolean).join(' · ')}
                  </p>
                  {talk.description && (
                    <p className="mt-2 text-stone-600 text-sm leading-relaxed">{talk.description}</p>
                  )}
                </div>
              </div>

              {talk.video_url && (
                <div className={buttonColumn}>
                  <a
                    href={talk.video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={primaryButton}
                  >
                    <HiExternalLink className="text-lg" />
                    <span>Watch on YouTube</span>
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
