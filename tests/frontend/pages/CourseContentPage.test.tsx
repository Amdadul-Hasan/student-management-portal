import { screen, waitFor, within } from '@testing-library/react';
import type { LabWithMaterials, Material } from 'portal-shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CourseContentPage from '../../../frontend/src/pages/CourseContentPage';
import { mockedApi, renderWithRouter, stubDialog } from '../helpers';

vi.mock('../../../frontend/src/api');

const makeMaterial = (o: Partial<Material> = {}): Material => ({
  id: 1, lab_id: 1, category: 'Slides', title: 'Intro Deck', url: 'https://example.com/slides', position: 0, ...o,
});

const makeLab = (o: Partial<LabWithMaterials> = {}): LabWithMaterials => ({
  id: 1, semester_id: 1, phase: 'Phase 1: Development Foundations', number: 1, title: 'Modern Developer Workflow', topics: '- Git basics', week: 1, materials: [], ...o,
});

describe('CourseContentPage', () => {
  beforeEach(() => { stubDialog(); });
  afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); });

  it('shows loading, empty labs message, and load error state', async () => {
    mockedApi.getLabs.mockResolvedValueOnce([]);
    mockedApi.getMaterials.mockResolvedValueOnce([]);
    renderWithRouter(<CourseContentPage />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(await screen.findByText('No labs yet. Run the seed script from CONT-02')).toBeInTheDocument();

    mockedApi.getLabs.mockRejectedValueOnce(new Error('Network error'));
    mockedApi.getMaterials.mockResolvedValueOnce([]);
    renderWithRouter(<CourseContentPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error');
  });

  it('edits and saves a lab', async () => {
    const lab = makeLab();
    mockedApi.getLabs.mockResolvedValue([lab]);
    mockedApi.getMaterials.mockResolvedValue([]);
    mockedApi.updateLab.mockResolvedValue({ ...lab, title: 'Updated Lab', week: 3, topics: '- Updated' });

    const { user } = renderWithRouter(<CourseContentPage />);
    const section = await screen.findByRole('region', { name: 'Lab 1' });
    await user.clear(within(section).getByLabelText('Title'));
    await user.type(within(section).getByLabelText('Title'), 'Updated Lab');
    await user.clear(within(section).getByLabelText('Week'));
    await user.type(within(section).getByLabelText('Week'), '3');
    await user.clear(within(section).getByLabelText('Topics (markdown)'));
    await user.type(within(section).getByLabelText('Topics (markdown)'), '- Updated');
    await user.click(within(section).getByRole('button', { name: 'Save lab' }));

    await waitFor(() => expect(mockedApi.updateLab).toHaveBeenCalledWith(1, { title: 'Updated Lab', week: 3, topics: '- Updated' }));
    expect(await within(section).findByRole('status')).toHaveTextContent('Saved.');
  });

  it('adds, edits, reorders, and removes materials with safe link attributes and dialog confirmation', async () => {
    const m1 = makeMaterial({ id: 10, lab_id: null, category: 'Guide', title: 'Setup A', url: 'https://example.com/a', position: 0 });
    const m2 = makeMaterial({ id: 11, lab_id: null, category: 'Docs', title: 'Setup B', url: 'https://example.com/b', position: 1 });
    mockedApi.getLabs.mockResolvedValue([makeLab()]);
    mockedApi.getMaterials.mockResolvedValue([m1, m2]);
    mockedApi.createMaterial.mockResolvedValue(makeMaterial({ id: 12, lab_id: null, category: 'Video', title: 'Setup C', url: 'https://example.com/c', position: 2 }));
    mockedApi.updateMaterial.mockResolvedValue({ ...m1, title: 'Setup A Edited' });
    mockedApi.reorderMaterials.mockResolvedValue([m2, m1]);
    mockedApi.deleteMaterial.mockResolvedValue({ deleted: true });

    const { user } = renderWithRouter(<CourseContentPage />);
    const lib = await screen.findByRole('region', { name: 'General resource library' });
    expect(within(lib).getByRole('link', { name: 'Setup A' })).toHaveAttribute('target', '_blank');
    expect(within(lib).getByRole('link', { name: 'Setup A' })).toHaveAttribute('rel', 'noopener noreferrer');

    await user.click(within(within(lib).getAllByRole('listitem')[1]).getByRole('button', { name: 'Move up' }));
    await waitFor(() => expect(mockedApi.reorderMaterials).toHaveBeenCalledWith({ lab_id: null, material_ids: [11, 10] }));

    await user.type(within(lib).getByLabelText('Category'), 'Video');
    await user.type(within(lib).getByLabelText('Material title'), 'Setup C');
    await user.type(within(lib).getByLabelText('HTTPS URL'), 'https://example.com/c');
    await user.click(within(lib).getByRole('button', { name: 'Add material' }));
    await waitFor(() => expect(mockedApi.createMaterial).toHaveBeenCalledWith({ lab_id: null, category: 'Video', title: 'Setup C', url: 'https://example.com/c' }));

    await user.click(within(within(lib).getAllByRole('listitem')[0]).getByRole('button', { name: 'Edit' }));
    await user.clear(within(lib).getByLabelText('Material title'));
    await user.type(within(lib).getByLabelText('Material title'), 'Setup A Edited');
    await user.click(within(lib).getByRole('button', { name: 'Save material' }));
    await waitFor(() => expect(mockedApi.updateMaterial).toHaveBeenCalledWith(10, { category: 'Guide', title: 'Setup A Edited', url: 'https://example.com/a' }));

    await user.click(within(within(lib).getAllByRole('listitem')[0]).getByRole('button', { name: 'Remove' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(mockedApi.deleteMaterial).toHaveBeenCalledWith(10));
  });
});
