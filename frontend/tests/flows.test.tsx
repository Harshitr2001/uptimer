import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { LoginForm } from '@/features/auth/AuthForms';
import { CreateContactGroup } from '@/features/contacts/ContactEditor';
import { ContactGroups } from '@/features/contacts/ContactGroups';
import { Dashboard } from '@/features/monitors/Dashboard';
import { CreateMonitor, EditMonitor } from '@/features/monitors/MonitorEditor';
import { MonitorPage } from '@/features/monitors/MonitorPage';
import { PublicStatusPage } from '@/features/status-page/PublicStatusPage';
import { StatusPageSettings } from '@/features/status-page/StatusPageSettings';
import { MockApi } from './support/mockApi';
import { navigation } from './support/navigation';

let api: MockApi;
beforeEach(() => {
  api = new MockApi();
});

const user = userEvent.setup();
const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
const choose = async (monitor: string, action: string) => {
  await click(`Actions for ${monitor}`);
  await user.click(screen.getByRole('menuitem', { name: action }));
};

describe('login', () => {
  const fill = async (password: string) => {
    await user.type(screen.getByLabelText('Username or email'), 'robin');
    await user.type(screen.getByLabelText('Password'), password);
    await click('Log in');
  };

  test('shows what is missing without asking the server', async () => {
    api.signedIn = false;
    api.render(<LoginForm next="/ssl" />, { guard: false });
    await click('Log in');
    expect(screen.getByText('Enter your password.')).toBeVisible();
    expect(screen.getByLabelText('Username or email')).toHaveFocus();
  });

  test('shows the error of the server', async () => {
    api.signedIn = false;
    api.render(<LoginForm next="/ssl" />, { guard: false });
    await fill('wrong');
    expect(await screen.findByRole('alert')).toHaveTextContent('The username or password is wrong.');
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  test('accepts a short old password and opens the page that was asked for', async () => {
    api.signedIn = false;
    api.render(<LoginForm next="/ssl" />, { guard: false });
    await fill('right');
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/ssl'));
  });

  test('a signed-out visitor is sent to the login and can come back', async () => {
    api.signedIn = false;
    api.render(<Dashboard />);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/login?next=%2Fstatus'));
  });
});

describe('dashboard', () => {
  test('lists monitors with their state and hides passwords', async () => {
    api.render(<Dashboard />);
    const row = (await screen.findByRole('link', { name: 'Mail server' })).closest('li')!;
    expect(within(row).getByText('Down')).toBeInTheDocument();
    expect(within(row).getByText('mail.example:587')).toBeVisible();
    expect(within(row).getByRole('img', { name: 'Last 3 checks: 2 failed' })).toBeInTheDocument();
    expect(screen.getByText('redis://•••@cache.example')).toBeVisible();
  });

  test('searches', async () => {
    api.render(<Dashboard />);
    await user.type(await screen.findByRole('searchbox'), 'mail');
    expect(screen.queryByRole('link', { name: 'Shop website' })).not.toBeInTheDocument();
    await user.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText('Nothing matches “mailzzz”')).toBeVisible();
  });

  test('pauses a monitor', async () => {
    api.render(<Dashboard />);
    await screen.findByRole('link', { name: 'Shop website' });
    await choose('Shop website', 'Pause');
    expect(await screen.findByText('Shop website is paused.')).toBeInTheDocument();
    const row = screen.getByRole('link', { name: 'Shop website' }).closest('li')!;
    expect(within(row).getByText('Paused')).toBeInTheDocument();
  });

  test('deletes a monitor only after a confirmation', async () => {
    api.render(<Dashboard />);
    await screen.findByRole('link', { name: 'Shop website' });
    await choose('Shop website', 'Delete');
    expect(api.monitors).toHaveLength(3);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Shop website' })).not.toBeInTheDocument());
    expect(api.monitors).toHaveLength(2);
  });

  test('invites to create the first monitor', async () => {
    api.monitors = [];
    api.render(<Dashboard />);
    expect(await screen.findByText('No monitors yet')).toBeVisible();
  });
});

describe('monitor form', () => {
  test('marks wrong fields and focuses the first one', async () => {
    api.render(<CreateMonitor type="http" />);
    await user.type(await screen.findByLabelText('URL'), 'shop');
    await click('Create monitor');
    expect(screen.getByLabelText('Name')).toHaveFocus();
    expect(screen.getByLabelText('URL')).toBeInvalid();
    expect(api.calls).toHaveLength(0);
  });

  test('creates a monitor', async () => {
    api.render(<CreateMonitor type="tcp" />);
    await user.type(await screen.findByLabelText('Name'), 'Queue');
    await user.type(screen.getByLabelText('Host'), 'queue.example');
    await user.type(screen.getByLabelText('Port'), '5672');
    await click('Create monitor');
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledWith('/status'));
    expect(api.lastCall('createMonitor')).toMatchObject({ type: 'tcp', name: 'Queue', port: 5672, notificationId: 1, active: true });
  });

  test('keeps a paused monitor paused when it is edited', async () => {
    api.render(<EditMonitor type="redis" monitorId="3" />);
    const name = await screen.findByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Cache');
    await click('Save changes');
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledWith('/uptime/view/redis/3/24'));
    expect(api.lastCall('updateMonitor')).toMatchObject({ name: 'Cache', active: false, url: 'redis://app:secret@cache.example' });
  });

  test('says when a monitor does not exist', async () => {
    api.render(<EditMonitor type="http" monitorId="99" />);
    expect(await screen.findByText('This monitor does not exist.')).toBeVisible();
  });
});

describe('monitor page', () => {
  test('shows statistics, incidents and the details of a check on a later page', async () => {
    api.render(<MonitorPage type="http" monitorId={1} range="24" />);
    expect(await screen.findByText('97.50%')).toBeVisible();
    expect(screen.getByText('1.50 s')).toBeVisible();
    expect(screen.getByText('5 min 30 s')).toBeVisible();

    await screen.findByText('1–10 of 23');
    await click('Next page');
    await screen.findByText('11–20 of 23');
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Details of/ })).toHaveLength(10));
    await user.click(screen.getAllByRole('button', { name: /^Details of/ })[0]);
    const drawer = screen.getByRole('dialog');
    expect(await within(drawer).findByText('Body of check 490')).toBeVisible();
    expect(within(drawer).getByText('text/html')).toBeVisible();
  });
});

describe('contact groups', () => {
  test('creates a group with the address that is still typed in', async () => {
    api.render(<CreateContactGroup />);
    await user.type(await screen.findByLabelText('Name'), 'Support');
    await click('Create group');
    expect(screen.getByText('Add at least one email address or Slack channel.')).toBeVisible();
    await user.type(screen.getByLabelText('Add an email address'), 'help@example.com');
    await click('Create group');
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledWith('/contact'));
    expect(api.lastCall('createNotificationGroup')).toMatchObject({ groupName: 'Support', emails: '["help@example.com"]', slack: '[]' });
  });

  test('reports both counts of a test alert', async () => {
    api.testResult = { sent: 1, failed: 2 };
    api.render(<ContactGroups />);
    await user.click(await screen.findByRole('button', { name: 'Send test alert' }));
    expect(await screen.findByText('Test alert for On-call team: 1 sent, 2 failed.')).toBeInTheDocument();
  });

  test('shows why a group cannot be deleted', async () => {
    api.render(<ContactGroups />);
    await screen.findByText('On-call team');
    await choose('On-call team', 'Delete');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Shop website still uses this group.')).toBeInTheDocument();
    expect(screen.getByText('On-call team')).toBeInTheDocument();
  });
});

describe('status page', () => {
  test('saves the chosen monitors and then shows the link', async () => {
    api.render(<StatusPageSettings />);
    await user.click(await screen.findByRole('checkbox', { name: /Shop website/ }));
    await click('Save');
    expect(await screen.findByText(`${window.location.origin}/s/robin-status`)).toBeVisible();
    expect(api.lastCall('saveStatusPage')).toMatchObject({ slug: 'robin-status', enabled: true, monitorIds: [1] });
  });

  test('the public page needs no login', async () => {
    api.signedIn = false;
    api.publicPages.shop = {
      title: 'Shop status',
      updatedAt: '2026-05-04T12:00:00.000Z',
      monitors: [
        { name: 'Checkout', type: 'http', active: true, status: 1, uptime: 98.2, days: [{ date: '2026-05-04', uptime: 98.2 }] }
      ]
    };
    api.render(<PublicStatusPage slug="shop" />, { guard: false });
    expect(await screen.findByRole('heading', { name: 'Shop status' })).toBeVisible();
    expect(screen.getByText('All services are down')).toBeVisible();
    expect(screen.getByRole('img', { name: 'Checkout, last 1 days: failures on 4 May 2026 98.20%' })).toBeInTheDocument();
  });

  test('a page that is off is not found', async () => {
    api.render(<PublicStatusPage slug="gone" />, { guard: false });
    expect(await screen.findByText('Status page not found')).toBeVisible();
  });
});
