// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, screen, fireEvent } from '@testing-library/react';
import { ColorWell } from '@/components/ui/color-well';

afterEach(cleanup);

const well = () => screen.getByLabelText<HTMLInputElement>('Branch color');

describe('ColorWell', () => {
  it('is one native picker showing the chosen color', () => {
    render(<ColorWell label="Branch color" value="#3B82F6" onChange={() => {}} />);
    expect(well().type).toBe('color');
    expect(well().value).toBe('#3b82f6');
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('reports every change live through onChange', () => {
    const onChange = vi.fn();
    render(<ColorWell label="Branch color" value="#3b82f6" onChange={onChange} />);
    fireEvent.input(well(), { target: { value: '#ef4444' } });
    expect(onChange).toHaveBeenCalledWith('#ef4444');
  });

  it('with onCommit, shows the drag live but reports only when the picker settles', () => {
    const onCommit = vi.fn();
    render(<ColorWell label="Branch color" value="#3b82f6" onCommit={onCommit} />);
    fireEvent.input(well(), { target: { value: '#ef4444' } });
    expect(well().value).toBe('#ef4444');
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.change(well(), { target: { value: '#ef4444' } });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('#ef4444');
  });

  it('follows a value changed from outside', () => {
    const { rerender } = render(<ColorWell label="Branch color" value="#3b82f6" onChange={() => {}} />);
    rerender(<ColorWell label="Branch color" value="#10b981" onChange={() => {}} />);
    expect(well().value).toBe('#10b981');
  });

  it('gives the native picker a six-digit hex whatever it is handed', () => {
    render(<ColorWell label="Branch color" value="#abc" onChange={() => {}} />);
    expect(well().value).toBe('#aabbcc');
    cleanup();
    render(<ColorWell label="Branch color" value="#11223344" onChange={() => {}} />);
    expect(well().value).toBe('#112233');
    cleanup();
    render(<ColorWell label="Branch color" value="nonsense" onChange={() => {}} />);
    expect(well().value).toBe('#888888');
  });

  it('can be disabled', () => {
    render(<ColorWell label="Branch color" value="#3b82f6" onChange={() => {}} disabled />);
    expect(well().disabled).toBe(true);
  });
});
