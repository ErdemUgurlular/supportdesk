import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import {
  Skeleton,
  SkeletonCard,
  SkeletonTicket,
  SkeletonUserRow,
  SkeletonDashboardStat,
} from "@/components/layout/Skeleton";

describe("Skeleton Components", () => {
  it("renders base skeleton element", () => {
    render(<Skeleton variant="text" />);
    expect(screen.getByTestId("skeleton-text")).toBeInTheDocument();
  });

  it("renders base skeleton header variant", () => {
    render(<Skeleton variant="header" />);
    expect(screen.getByTestId("skeleton-header")).toBeInTheDocument();
  });

  it("renders base skeleton badge variant", () => {
    render(<Skeleton variant="badge" />);
    expect(screen.getByTestId("skeleton-badge")).toBeInTheDocument();
  });

  it("renders SkeletonCard with header and text skeletons", () => {
    render(<SkeletonCard />);
    expect(screen.getByTestId("skeleton-header")).toBeInTheDocument();
    // SkeletonText with count=3 renders: text, text, short (last is short variant)
    expect(screen.getAllByTestId("skeleton-text")).toHaveLength(2);
    expect(screen.getAllByTestId("skeleton-short")).toHaveLength(1);
  });

  it("renders SkeletonTicket with header, content, and badges", () => {
    render(<SkeletonTicket />);
    expect(screen.getByTestId("skeleton-header")).toBeInTheDocument();
    // The title skeleton uses variant="text"
    expect(screen.getAllByTestId("skeleton-text")).toHaveLength(1);
    expect(screen.getAllByTestId("skeleton-short")).toHaveLength(2);
    expect(screen.getAllByTestId("skeleton-badge")).toHaveLength(2);
  });

  it("renders SkeletonUserRow with avatar, user info, and badges", () => {
    render(<SkeletonUserRow />);
    expect(screen.getByTestId("skeleton-avatar")).toBeInTheDocument();
    expect(screen.getByTestId("skeleton-text")).toBeInTheDocument();
    expect(screen.getAllByTestId("skeleton-short")).toHaveLength(2);
    expect(screen.getAllByTestId("skeleton-badge")).toHaveLength(3);
  });

  it("renders SkeletonDashboardStat with label and value skeletons", () => {
    render(<SkeletonDashboardStat />);
    expect(screen.getAllByTestId("skeleton-text")).toHaveLength(2);
  });

  it("applies custom className to skeleton components", () => {
    render(<Skeleton variant="text" className="custom-skeleton-class" />);
    const element = screen.getByTestId("skeleton-text");
    expect(element).toHaveClass("custom-skeleton-class");
  });
});
