import React from 'react';
import { FaqRow } from '../components/settings/FaqRow';
import { SettingsGroup } from '../components/settings/SettingsGroup';
import { SettingsRow } from '../components/settings/SettingsRow';
import { SettingsScreen } from '../components/settings/SettingsScreen';
import { HELP_TOPICS } from '../data/helpData';
import { canEmailSupport, emailSupport } from '../services/support';

interface HelpScreenProps {
  onBack: () => void;
  backLabel?: string;
  /** A question that is already open, for links to one answer. */
  openQuestion?: string;
  /** Shows the first-time tour again. */
  onTakeTour: () => void;
}

export const HelpScreen: React.FC<HelpScreenProps> = ({ onBack, backLabel, openQuestion, onTakeTour }) => (
  <SettingsScreen
    title="Help & support"
    subtitle="Quick answers to common questions."
    onBack={onBack}
    backLabel={backLabel}
  >
    <SettingsGroup title="Getting started">
      <SettingsRow
        icon="compass"
        title="Take the app tour"
        subtitle="A quick look at the main features"
        onPress={onTakeTour}
      />
    </SettingsGroup>
    {HELP_TOPICS.map(({ title, questions }) => (
      <SettingsGroup key={title} title={title}>
        {questions.map((item) => (
          <FaqRow key={item.question} {...item} startOpen={item.question === openQuestion} />
        ))}
      </SettingsGroup>
    ))}
    {canEmailSupport ? (
      <SettingsGroup title="Still need help?">
        <SettingsRow
          icon="mail"
          title="Email us"
          subtitle="Please don’t include passwords or payment details"
          role="link"
          onPress={() => void emailSupport('Help with Swippe')}
        />
      </SettingsGroup>
    ) : null}
  </SettingsScreen>
);
