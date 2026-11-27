package com.wholesale.orderapp.service;

import com.wholesale.orderapp.dto.OrderDto.CreateOrderItemRequest;
import com.wholesale.orderapp.dto.OrderDto.CreateOrderRequest;
import com.wholesale.orderapp.entity.Order;
import com.wholesale.orderapp.entity.OrderItem;
import com.wholesale.orderapp.entity.Product;
import com.wholesale.orderapp.entity.Shop;
import com.wholesale.orderapp.entity.User;
import com.wholesale.orderapp.repository.OrderRepository;
import com.wholesale.orderapp.repository.ProductRepository;
import com.wholesale.orderapp.repository.ShopRepository;
import com.wholesale.orderapp.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;
import java.util.Random;

@Service
@Transactional
public class OrderService {

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private ShopRepository shopRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private UserRepository userRepository;

    public Order createOrder(CreateOrderRequest request) {
        if (request.getShopId() == null) {
            throw new IllegalArgumentException("Shop ID is required to create an order.");
        }

        Shop shop = shopRepository.findById(request.getShopId())
                .orElseThrow(() -> new IllegalArgumentException("Shop not found with ID: " + request.getShopId()));

        User user = null;
        if (request.getUserId() != null) {
            user = userRepository.findById(request.getUserId()).orElse(null);
        }

        Order order = new Order();
        order.setShop(shop);
        order.setUser(user);
        order.setSalesRepName(request.getSalesRepName() != null ? request.getSalesRepName() : (user != null ? user.getName() : "Sales Rep"));
        order.setOrderDate(LocalDate.now());
        order.setCreatedAt(LocalDateTime.now());
        order.setStatus("PENDING");
        order.setNotes(request.getNotes());
        order.setOrderNumber(generateOrderNumber());

        if (request.getItems() != null && !request.getItems().isEmpty()) {
            for (CreateOrderItemRequest itemReq : request.getItems()) {
                if (itemReq.getProductId() == null) continue;

                Product product = productRepository.findById(itemReq.getProductId())
                        .orElseThrow(() -> new IllegalArgumentException("Product not found with ID: " + itemReq.getProductId()));

                OrderItem item = new OrderItem();
                item.setProduct(product);
                item.setProductName(product.getName());
                item.setHsnCode(product.getHsnCode());
                item.setTaxGst(product.getTaxGst() != null ? product.getTaxGst() : 0.0);

                int qty = (itemReq.getQuantity() != null && itemReq.getQuantity() > 0) ? itemReq.getQuantity() : 1;
                int free = (itemReq.getFree() != null && itemReq.getFree() >= 0) ? itemReq.getFree() : 0;
                item.setQuantity(qty);
                item.setFree(free);

                // Determine netRate: user specified netRate, or user specified rate, or product default
                double netRate;
                if (itemReq.getNetRate() != null && itemReq.getNetRate() > 0) {
                    netRate = itemReq.getNetRate();
                } else if (itemReq.getRate() != null && itemReq.getRate() > 0) {
                    netRate = itemReq.getRate();
                } else {
                    netRate = product.getNetRate() != null ? product.getNetRate() : 0.0;
                }
                item.setNetRate(netRate);

                // Compute item line taxes and amount
                item.calculateAmounts();

                order.addItem(item);
            }
        }

        // Calculate and cache order totals
        order.calculateTotals();

        return orderRepository.save(order);
    }

    @Transactional(readOnly = true)
    public List<Order> getAllOrders() {
        return orderRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional(readOnly = true)
    public Optional<Order> getOrderById(Long id) {
        return orderRepository.findById(id);
    }

    @Transactional(readOnly = true)
    public List<Order> getOrdersByShopId(Long shopId) {
        return orderRepository.findByShopIdOrderByCreatedAtDesc(shopId);
    }

    public Order updateOrderStatus(Long id, String status) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Order not found with ID: " + id));
        order.setStatus(status.toUpperCase());
        return orderRepository.save(order);
    }

    public void deleteOrder(Long id) {
        if (!orderRepository.existsById(id)) {
            throw new IllegalArgumentException("Order not found with ID: " + id);
        }
        orderRepository.deleteById(id);
    }

    private String generateOrderNumber() {
        String datePart = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        int randomPart = 1000 + new Random().nextInt(9000);
        return "ORD-" + datePart + "-" + randomPart;
    }
}
