import React from 'react';
import { FaqRow } from '../components/settings/FaqRow';
import { SettingsGroup } from '../components/settings/SettingsGroup';
import { SettingsRow } from '../components/settings/SettingsRow';
import { SettingsScreen } from '../components/settings/SettingsScreen';
import { HELP_TOPICS } from '../data/helpData';
import { canEmailSupport, emailSupport } from '../services/support';

export const HelpScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <SettingsScreen title="Help & support" subtitle="Quick answers to common questions." onBack={onBack}>
    {HELP_TOPICS.map(({ title, questions }) => (
      <SettingsGroup key={title} title={title}>
        {questions.map((item) => (
          <FaqRow key={item.question} {...item} />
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
