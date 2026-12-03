// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import { writeBody } from '../domain/metadata.js';
import { FakeGitHub } from './FakeGitHub.js';

/**
 * A small plan shaped like the mockups' sample data. Numbers are created in this order,
 * so later numbers are newer and more recently updated.
 */
export function seedPlan(fake = new FakeGitHub()): FakeGitHub {
  fake.add(
    {
      title: 'SSO with SCIM',
      labels: ['kind:roadmap', 'horizon:now', 'auth'],
      assignee: 'jberkeley',
      body: writeBody('Provision users.', { target: '2027-Q1' }),
    },
    12,
  );
  fake.add(
    { title: 'Scheduled runs', labels: ['kind:roadmap', 'horizon:next'], assignee: 'rtorres' },
    18,
  );
  fake.add({ title: 'Mobile chat', labels: ['kind:roadmap', 'horizon:later'] }, 37);

  fake.add(
    {
      title: 'SCIM: map groups to roles',
      labels: ['status:progress', 'priority:high', 'auth'],
      assignee: 'jberkeley',
    },
    142,
  );
  fake.add(
    {
      title: 'SCIM Groups 500 on PATCH',
      labels: ['status:review', 'priority:urgent', 'bug'],
      assignee: 'asingh',
    },
    139,
  );
  fake.add(
    {
      title: 'Spike: gh CLI storage',
      labels: ['status:progress', 'priority:medium'],
      body: writeBody('Try the gh CLI.', { idea: 300 }),
      assignee: 'mkim',
    },
    151,
  );
  fake.add(
    {
      title: 'Store page numbers',
      labels: ['priority:high'],
      state: 'closed',
      state_reason: 'completed',
    },
    157,
  );
  fake.add(
    {
      title: 'Removed issue',
      labels: ['status:todo'],
      state: 'closed',
      state_reason: 'not_planned',
    },
    133,
  );
  fake.add(
    {
      title: 'Chat input loses draft',
      labels: ['chat', 'bug'],
      body: writeBody('Switching projects drops text.', { idea: 308 }),
    },
    162,
  );

  fake.add(
    {
      title: 'Auto-suggest related ideas',
      labels: ['kind:idea', 'idea:discussing', 'ui'],
      author: 'jberkeley',
      body: writeBody('Use search to suggest links.\n\nMore detail.', {
        roadmap: 12,
        issues: [151],
      }),
    },
    300,
  );
  fake.add(
    {
      title: 'Keep unsent chat drafts',
      labels: ['kind:idea', 'idea:discussing', 'chat'],
      author: 'lpatel',
      body: writeBody('A proposed fix for #162.', { issues: [162] }),
    },
    308,
  );
  fake.add(
    { title: 'Inline PDF annotation', labels: ['kind:idea', 'idea:parked'], author: 'mkim' },
    307,
  );

  fake.add({ title: 'Project fields', labels: ['draft', 'infra'], assignee: 'jberkeley' }, 164);
  fake.add({ title: 'GitHub adapter', labels: ['draft'] }, 165);
  fake.add({ title: 'Save chat draft locally', labels: ['draft', 'chat'] }, 168);

  for (const child of [142, 139, 151, 157]) {
    fake.link(12, child);
  }
  fake.link(300, 164);
  fake.link(300, 165);
  fake.link(308, 168);
  fake.block(142, 139);
  fake.upvote(300, 'jberkeley');
  fake.upvote(300, 'mkim');
  fake.upvote(308, 'lpatel');
  return fake;
}
