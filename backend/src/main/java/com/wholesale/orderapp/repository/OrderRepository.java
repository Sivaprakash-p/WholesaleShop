package com.wholesale.orderapp.repository;

import com.wholesale.orderapp.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findAllByOrderByCreatedAtDesc();
    List<Order> findByShopIdOrderByCreatedAtDesc(Long shopId);
    List<Order> findByStatusOrderByCreatedAtDesc(String status);
    Optional<Order> findByOrderNumber(String orderNumber);
}
